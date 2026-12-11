// Récompenses d'invitation : quand un membre rejoint le serveur avec le lien
// d'invitation d'un autre membre, l'invitant reçoit le montant réglé par les
// administrateurs (/invitations). Une seule récompense par membre invité et par
// serveur : partir et revenir ne paie pas une seconde fois. Ni les bots, ni
// l'auto-invitation ne rapportent. Le versement passe par la même transaction
// que les autres gains (verrou du joueur, journal financier).
import {
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Client,
  type Guild,
  type GuildMember,
  type Interaction,
  type Invite,
} from 'discord.js';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { initialPlayer, type Player } from '../src/game/core';
import { assertWallet } from '../src/game/finance';
import { staffRole } from '../src/server/permissions';
import { walletAuditContext } from '../src/server/wallet-audit';

export const inviteRules = { maxAmount: 100000 };

export type InviteUse = {
  code: string;
  uses: number;
  maxUses: number;
  inviterId: string | null;
};

// Lien utilisé par le nouveau membre : celui dont le compteur a augmenté ; à
// défaut, un lien à usage limité qui vient de disparaître après son dernier
// usage. Si plusieurs liens sont possibles, on ne devine pas.
export function findUsedInvite(
  before: Map<string, InviteUse>,
  after: Map<string, InviteUse>,
): InviteUse | null {
  const grown = [...after.values()].filter(
    (i) => i.uses > (before.get(i.code)?.uses ?? 0),
  );
  if (grown.length === 1) return grown[0];
  if (grown.length > 1) return null;
  const vanished = [...before.values()].filter(
    (i) => !after.has(i.code) && i.maxUses > 0 && i.uses + 1 >= i.maxUses,
  );
  return vanished.length === 1 ? vanished[0] : null;
}

export const invitesCommand = new SlashCommandBuilder()
  .setName('invitations')
  .setDescription('Récompense en Munny pour chaque membre invité')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('montant')
      .setDescription('Régler les Munny reçus par invitation (0 = désactivé)')
      .addIntegerOption((o) =>
        o
          .setName('valeur')
          .setDescription('Munny par membre invité')
          .setMinValue(0)
          .setMaxValue(inviteRules.maxAmount)
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('voir')
      .setDescription('Montant actuel et meilleurs invitants du serveur'),
  );

const toUse = (invite: Invite): InviteUse => ({
  code: invite.code,
  uses: invite.uses ?? 0,
  maxUses: invite.maxUses ?? 0,
  inviterId: invite.inviterId ?? invite.inviter?.id ?? null,
});

export class InviteRewards {
  private cache = new Map<string, Map<string, InviteUse>>();
  private warned = new Set<string>();

  constructor(
    private db: Pool,
    private client: Client,
  ) {}

  private warn(guildId: string, message: string) {
    if (this.warned.has(guildId)) return;
    this.warned.add(guildId);
    console.error(message);
  }

  async snapshot(guild: Guild) {
    try {
      const invites = await guild.invites.fetch();
      const map = new Map([...invites.values()].map((i) => [i.code, toUse(i)]));
      this.cache.set(guild.id, map);
      return map;
    } catch {
      this.warn(
        guild.id,
        'Invitations : liste inaccessible (permission « Gérer le serveur » requise).',
      );
      return null;
    }
  }

  async load() {
    for (const guild of this.client.guilds.cache.values())
      await this.snapshot(guild);
  }

  onInviteCreate(invite: Invite) {
    if (!invite.guild) return;
    const map = this.cache.get(invite.guild.id) ?? new Map();
    map.set(invite.code, toUse(invite));
    this.cache.set(invite.guild.id, map);
  }

  onInviteDelete(invite: Invite) {
    // Conservé jusqu'à la prochaine arrivée : un lien à usage unique disparaît
    // justement quand il vient de servir.
    void invite;
  }

  async onMemberAdd(member: GuildMember) {
    if (member.user.bot) return;
    const before = this.cache.get(member.guild.id) ?? new Map();
    const after = await this.snapshot(member.guild);
    if (!after) return;
    const used = findUsedInvite(before, after);
    const inviterId = used?.inviterId;
    if (!inviterId || inviterId === member.id) return;
    const inviter = await this.client.users.fetch(inviterId).catch(() => null);
    if (!inviter || inviter.bot) return;
    const paid = await this.reward(
      member.guild.id,
      member.id,
      inviterId,
      inviter.username,
    );
    if (paid > 0)
      await inviter
        .send({
          content: `Merci pour l’invitation ! **${paid.toLocaleString('fr-FR')} Munny** ajoutés à votre compte SoraRNG pour l’arrivée de ${member.user.username}.`,
          allowedMentions: { parse: [] },
        })
        .catch(() => {});
  }

  // Versement : renvoie le montant payé (0 si rien n'est dû).
  async reward(
    guildId: string,
    inviteeId: string,
    inviterId: string,
    inviterName: string,
  ) {
    const db = await this.db.connect();
    try {
      await db.query('BEGIN');
      const amount =
        (
          await db.query(
            'SELECT amount FROM "InviteConfig" WHERE "guildId"=$1',
            [guildId],
          )
        ).rows[0]?.amount ?? 0;
      if (!amount) {
        await db.query('ROLLBACK');
        return 0;
      }
      // Une seule récompense par membre invité et par serveur.
      const claimed = await db.query(
        `INSERT INTO "InviteReward" ("guildId","inviteeId","inviterId",amount)
         VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING 1`,
        [guildId, inviteeId, inviterId, amount],
      );
      if (!claimed.rowCount) {
        await db.query('ROLLBACK');
        return 0;
      }
      await db.query(
        'INSERT INTO "Player" (id,name,state) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING',
        [inviterId, inviterName, JSON.stringify(initialPlayer())],
      );
      const state = (
        await db.query('SELECT state FROM "Player" WHERE id=$1 FOR UPDATE', [
          inviterId,
        ])
      ).rows[0].state as Player;
      if (state.moderation?.suspended) {
        // Compte suspendu : l'invitation est consommée mais rien n'est versé.
        await db.query(
          'UPDATE "InviteReward" SET amount=0 WHERE "guildId"=$1 AND "inviteeId"=$2',
          [guildId, inviteeId],
        );
        await db.query('COMMIT');
        return 0;
      }
      const key = `invite:${guildId}:${inviteeId}`;
      await walletAuditContext(db, {
        source: 'discord',
        kind: 'invite.reward',
        actor: inviteeId,
        reference: key,
      });
      state.munny += amount;
      assertWallet(state);
      await db.query('UPDATE "Player" SET state=$2 WHERE id=$1', [
        inviterId,
        JSON.stringify(state),
      ]);
      await db.query(
        'INSERT INTO "Operation" (id,"playerId",key,kind,delta,result,request) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [
          randomUUID(),
          inviterId,
          key,
          'invite.reward',
          amount,
          JSON.stringify({ guildId, inviteeId, amount }),
          JSON.stringify({ inviteeId }),
        ],
      );
      await db.query('COMMIT');
      return amount;
    } catch (error) {
      await db.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      db.release();
    }
  }

  async handle(interaction: Interaction) {
    if (
      !interaction.isChatInputCommand() ||
      interaction.commandName !== 'invitations'
    )
      return false;
    const command = interaction as ChatInputCommandInteraction;
    const reply = (content: string) =>
      command.reply({
        content,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    if (staffRole(command.user.id) !== 'admin' || !command.guildId) {
      await reply('Cette commande est réservée aux administrateurs SoraRNG.');
      return true;
    }
    const guildId = command.guildId;
    if (command.options.getSubcommand() === 'montant') {
      const amount = command.options.getInteger('valeur', true);
      if (amount < 0 || amount > inviteRules.maxAmount) {
        await reply('Montant invalide.');
        return true;
      }
      await this.db.query(
        `INSERT INTO "InviteConfig" ("guildId",amount,"updatedBy") VALUES ($1,$2,$3)
         ON CONFLICT ("guildId") DO UPDATE SET amount=EXCLUDED.amount,"updatedBy"=EXCLUDED."updatedBy","updatedAt"=now()`,
        [guildId, amount, command.user.id],
      );
      await reply(
        amount
          ? `Récompense d’invitation réglée : **${amount.toLocaleString('fr-FR')} Munny** par nouveau membre invité (une seule fois par membre).`
          : 'Récompenses d’invitation désactivées sur ce serveur.',
      );
      return true;
    }
    const amount =
      (
        await this.db.query(
          'SELECT amount FROM "InviteConfig" WHERE "guildId"=$1',
          [guildId],
        )
      ).rows[0]?.amount ?? 0;
    const top = (
      await this.db.query(
        `SELECT "inviterId",count(*)::int AS n,sum(amount)::int AS total FROM "InviteReward"
          WHERE "guildId"=$1 GROUP BY 1 ORDER BY n DESC,total DESC LIMIT 5`,
        [guildId],
      )
    ).rows as { inviterId: string; n: number; total: number }[];
    await reply(
      `${amount ? `Récompense actuelle : **${amount.toLocaleString('fr-FR')} Munny** par membre invité.` : 'Récompenses d’invitation désactivées.'}\n${
        top.length
          ? top
              .map(
                (t, i) =>
                  `${i + 1}. <@${t.inviterId}> · ${t.n} invité${t.n > 1 ? 's' : ''} · ${t.total.toLocaleString('fr-FR')} Munny`,
              )
              .join('\n')
          : 'Aucune invitation récompensée pour l’instant.'
      }`,
    );
    return true;
  }
}
