// Verrou vocal : le propriétaire choisit un membre et un salon vocal ; dès que
// ce membre rejoint ou change de salon vocal sur le serveur, le bot le ramène
// dans le salon choisi. Commande réservée aux identifiants Discord listés dans
// VOICE_LOCK_OWNER_IDS (réglage du serveur) : sans réglage, personne ne peut
// s'en servir. Le membre peut toujours quitter le vocal ; le bot ne déplace
// que quelqu'un déjà connecté à un salon.
import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  type VoiceState,
} from 'discord.js';
import type { Pool } from 'pg';

export type VoiceLock = { guildId: string; userId: string; channelId: string };

const snowflake = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{17,20}$/.test(v);

export function voiceLockOwners(
  env: Record<string, string | undefined> = process.env,
) {
  return new Set(
    (env.VOICE_LOCK_OWNER_IDS ?? '')
      .split(',')
      .map((v) => v.trim())
      .filter(snowflake),
  );
}

// Faut-il ramener le membre ? Seulement s'il est dans un salon vocal du
// serveur et que ce n'est pas le salon imposé.
export function lockTarget(
  lock: VoiceLock | undefined,
  channelId: string | null,
): string | null {
  if (!lock || !channelId || channelId === lock.channelId) return null;
  return lock.channelId;
}

export const voiceLockCommand = new SlashCommandBuilder()
  .setName('verrou-vocal')
  .setDescription('Imposer un salon vocal à un membre (propriétaire seulement)')
  // Masquée aux membres sans droits d'administration ; vérification par
  // identifiant à chaque utilisation.
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('poser')
      .setDescription('Ramener ce membre dans ce salon à chaque fois')
      .addUserOption((o) =>
        o
          .setName('membre')
          .setDescription('Membre à verrouiller')
          .setRequired(true),
      )
      .addChannelOption((o) =>
        o
          .setName('salon')
          .setDescription('Salon vocal imposé')
          .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName('retirer')
      .setDescription('Libérer ce membre')
      .addUserOption((o) =>
        o
          .setName('membre')
          .setDescription('Membre à libérer')
          .setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName('liste').setDescription('Verrous actifs sur ce serveur'),
  );

export class VoiceLocks {
  private locks = new Map<string, VoiceLock>();
  private warned = new Set<string>();
  private moving = new Map<string, { pending: boolean }>();

  constructor(
    private db: Pool,
    private client: Client,
    private owners = voiceLockOwners(),
  ) {}

  private key(guildId: string, userId: string) {
    return `${guildId}:${userId}`;
  }

  async load() {
    const { rows } = await this.db.query(
      'SELECT "guildId","userId","channelId" FROM "VoiceLock"',
    );
    this.locks = new Map(
      (rows as VoiceLock[]).map((l) => [this.key(l.guildId, l.userId), l]),
    );
    // Applique tout de suite aux membres déjà connectés ailleurs.
    for (const lock of this.locks.values()) {
      const guild = this.client.guilds.cache.get(lock.guildId);
      const state = guild?.voiceStates.cache.get(lock.userId);
      if (state) await this.enforce(state);
    }
  }

  find(guildId: string, userId: string) {
    return this.locks.get(this.key(guildId, userId));
  }

  async enforce(state: VoiceState) {
    const lock = this.find(state.guild.id, state.id);
    const target = lockTarget(lock, state.channelId);
    if (!target) return;
    // Un seul déplacement à la fois par membre, pour éviter les rafales.
    const k = this.key(state.guild.id, state.id);
    const currentMove = this.moving.get(k);
    if (currentMove) {
      currentMove.pending = true;
      return;
    }
    const move = { pending: false };
    this.moving.set(k, move);
    const started = Date.now();
    try {
      await state.setChannel(target, 'Verrou vocal');
      this.warned.delete(k);
    } catch {
      if (!this.warned.has(k)) {
        this.warned.add(k);
        console.error(
          'Verrou vocal : déplacement impossible (permission « Déplacer des membres » ou salon introuvable).',
        );
      }
    } finally {
      setTimeout(
        () => {
          this.moving.delete(k);
          if (!move.pending) return;
          const latest = state.guild.voiceStates.cache.get(state.id);
          if (latest) void this.enforce(latest);
        },
        Math.max(0, 1500 - (Date.now() - started)),
      ).unref();
    }
  }

  // À brancher sur Events.VoiceStateUpdate.
  async onVoiceState(before: VoiceState, after: VoiceState) {
    if (before.channelId !== after.channelId && after.channelId)
      await this.enforce(after);
  }

  async handle(interaction: Interaction) {
    if (
      !interaction.isChatInputCommand() ||
      interaction.commandName !== 'verrou-vocal'
    )
      return false;
    const command = interaction as ChatInputCommandInteraction;
    const reply = (content: string) =>
      command.reply({
        content,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    if (!this.owners.has(command.user.id) || !command.guildId) {
      await reply('Cette commande est réservée au propriétaire du bot.');
      return true;
    }
    const guildId = command.guildId;
    const sub = command.options.getSubcommand();
    if (sub === 'liste') {
      const list = [...this.locks.values()].filter(
        (l) => l.guildId === guildId,
      );
      await reply(
        list.length
          ? list.map((l) => `• <@${l.userId}> → <#${l.channelId}>`).join('\n')
          : 'Aucun verrou vocal sur ce serveur.',
      );
      return true;
    }
    const user = command.options.getUser('membre', true);
    if (sub === 'retirer') {
      await this.db.query(
        'DELETE FROM "VoiceLock" WHERE "guildId"=$1 AND "userId"=$2',
        [guildId, user.id],
      );
      this.locks.delete(this.key(guildId, user.id));
      await reply(`Verrou retiré : <@${user.id}> est libre.`);
      return true;
    }
    const channel = command.options.getChannel('salon', true);
    if (user.bot) {
      await reply('Impossible de verrouiller un bot.');
      return true;
    }
    await this.db.query(
      `INSERT INTO "VoiceLock" ("guildId","userId","channelId","createdBy")
       VALUES ($1,$2,$3,$4)
       ON CONFLICT ("guildId","userId") DO UPDATE SET "channelId"=EXCLUDED."channelId","createdBy"=EXCLUDED."createdBy","createdAt"=now()`,
      [guildId, user.id, channel.id, command.user.id],
    );
    this.locks.set(this.key(guildId, user.id), {
      guildId,
      userId: user.id,
      channelId: channel.id,
    });
    // S'il est déjà en vocal ailleurs, il est déplacé tout de suite.
    const state = command.guild?.voiceStates.cache.get(user.id);
    if (state) await this.enforce(state);
    await reply(
      `Verrou posé : <@${user.id}> sera ramené dans <#${channel.id}> à chaque fois qu’il rejoint un salon vocal.`,
    );
    return true;
  }
}
