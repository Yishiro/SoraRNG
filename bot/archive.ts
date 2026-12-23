// Archivage de salons textuels : /archiver lit l'historique d'un à cinq salons,
// en fait une page HTML autonome par salon et l'envoie en message privé au
// membre choisi. Rien n'est modifié ni supprimé sur le serveur, et rien n'est
// conservé par le bot. Réservé aux administrateurs SoraRNG, et seulement pour
// des salons qu'ils peuvent eux-mêmes lire.
import {
  AttachmentBuilder,
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type GuildTextBasedChannel,
  type Interaction,
  type Message,
  type User,
} from 'discord.js';
import { staffRole } from '../src/server/permissions';

export const archiveRules = {
  maxChannels: 5,
  maxMessages: 20000,
  // Marge sous la limite d'envoi de Discord (10 Mo par fichier).
  maxFileBytes: 8 * 1024 * 1024,
};

export type ArchivedMessage = {
  id: string;
  author: string;
  authorId: string;
  bot: boolean;
  createdAt: number;
  edited: boolean;
  content: string;
  replyTo: string | null;
  files: { name: string; url: string }[];
  extras: string[];
};

const channelTypes = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread,
  ChannelType.AnnouncementThread,
] as const;
const channelOptions = Array.from(
  { length: archiveRules.maxChannels },
  (_, i) => (i ? `salon${i + 1}` : 'salon'),
);

export const archiveCommand = new SlashCommandBuilder()
  .setName('archiver')
  .setDescription('Envoyer en privé une copie de salons textuels à un membre')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false);
channelOptions.forEach((name, i) => {
  archiveCommand.addChannelOption((o) =>
    o
      .setName(name)
      .setDescription(i ? 'Autre salon à archiver' : 'Salon à archiver')
      .addChannelTypes(...channelTypes)
      .setRequired(i === 0),
  );
  // Discord exige les options obligatoires avant les facultatives.
  if (i === 0)
    archiveCommand.addUserOption((o) =>
      o
        .setName('destinataire')
        .setDescription('Personne qui recevra la copie en message privé')
        .setRequired(true),
    );
});

export function toArchived(message: Message): ArchivedMessage {
  const forwarded = [...(message.messageSnapshots?.values() ?? [])];
  return {
    id: message.id,
    author:
      message.member?.displayName ??
      message.author.displayName ??
      message.author.username,
    authorId: message.author.id,
    bot: message.author.bot,
    createdAt: message.createdTimestamp,
    edited: message.editedTimestamp !== null,
    content: message.cleanContent,
    replyTo: forwarded.length ? null : (message.reference?.messageId ?? null),
    files: [message, ...forwarded].flatMap((source) =>
      [...(source.attachments?.values() ?? [])].map((a) => ({
        name: a.name,
        url: a.url,
      })),
    ),
    extras: [
      ...forwarded.map((s) => `Message transféré : ${s.content ?? ''}`),
      ...message.embeds.map((e) =>
        [
          e.title,
          e.description,
          ...e.fields.map((f) => `${f.name} : ${f.value}`),
          e.url,
          e.image?.url,
        ]
          .filter(Boolean)
          .join('\n'),
      ),
      ...[...message.stickers.values()].map((s) => `Autocollant : ${s.name}`),
      ...(message.poll
        ? [
            `Sondage : ${message.poll.question.text ?? ''}\n${[
              ...message.poll.answers.values(),
            ]
              .map((a) => `• ${a.text ?? ''}`)
              .join('\n')}`,
          ]
        : []),
    ].filter(Boolean),
  };
}

// Remonte l'historique page par page (du plus récent au plus ancien) et le
// renvoie dans l'ordre chronologique. Au-delà du plafond, les messages les plus
// anciens manquent et `truncated` le signale.
export async function collectMessages(
  fetchPage: (before: string | undefined) => Promise<ArchivedMessage[]>,
  max = archiveRules.maxMessages,
) {
  const all: ArchivedMessage[] = [];
  let before: string | undefined;
  for (;;) {
    const page = await fetchPage(before);
    if (!page.length) return { messages: all.reverse(), truncated: false };
    const room = max - all.length;
    if (page.length > room) {
      all.push(...page.slice(0, room));
      return { messages: all.reverse(), truncated: true };
    }
    all.push(...page);
    before = page[page.length - 1].id;
  }
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Europe/Paris',
});

function messageHtml(m: ArchivedMessage) {
  const files = m.files
    .map((f) =>
      /^https?:\/\//.test(f.url)
        ? `<li><a href="${escapeHtml(f.url)}" rel="noreferrer">${escapeHtml(f.name)}</a></li>`
        : `<li>${escapeHtml(f.name)}</li>`,
    )
    .join('');
  return `<article id="m${escapeHtml(m.id)}"><header><b title="${escapeHtml(m.authorId)}">${escapeHtml(m.author)}</b>${m.bot ? ' <i>bot</i>' : ''} <time>${dateFormat.format(m.createdAt)}</time>${m.edited ? ' <small>(modifié)</small>' : ''}${m.replyTo ? ` <a href="#m${escapeHtml(m.replyTo)}">en réponse à</a>` : ''}</header>${m.content ? `<p>${escapeHtml(m.content)}</p>` : ''}${m.extras.map((e) => `<blockquote>${escapeHtml(e)}</blockquote>`).join('')}${files ? `<ul>${files}</ul>` : ''}</article>\n`;
}

export type ArchiveInfo = {
  guild: string;
  channel: string;
  exportedAt: number;
  truncated: boolean;
};

// Une page HTML, ou plusieurs si le salon dépasse la taille d'envoi permise.
export function renderArchive(
  info: ArchiveInfo,
  messages: ArchivedMessage[],
  maxBytes = archiveRules.maxFileBytes,
): Buffer[] {
  const page = (body: string, part: number, total: number) =>
    Buffer.from(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>#${escapeHtml(info.channel)}</title>
<style>body{max-width:860px;margin:auto;padding:24px;background:#1f1f22;color:#e6e6e8;font:15px/1.5 system-ui,sans-serif}article{padding:10px 0;border-top:1px solid #38383d}p,blockquote{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}blockquote{padding-left:12px;border-left:3px solid #5a5a62}time,small,i{color:#a0a0a8;font-size:13px}a{color:#9cc4ff}article:target{background:#2c2c31}</style></head>
<body><h1>#${escapeHtml(info.channel)}</h1>
<p>${escapeHtml(info.guild)} · ${messages.length.toLocaleString('fr-FR')} messages · copie du ${dateFormat.format(info.exportedAt)} (heure de Paris)${total > 1 ? ` · partie ${part} sur ${total}` : ''}</p>
${info.truncated ? '<p><b>Copie partielle : les messages les plus anciens ne sont pas inclus.</b></p>' : ''}
<p><small>Les pièces jointes sont des liens vers Discord : ils expirent, enregistrez rapidement les fichiers utiles.</small></p>
${body}</body></html>`);
  const bodies: string[] = [];
  let current: string[] = [];
  let size = 0;
  // 4 Ko réservés à l'en-tête de chaque page.
  const budget = maxBytes - 4096;
  for (const message of messages) {
    const html = messageHtml(message);
    const bytes = Buffer.byteLength(html);
    if (current.length && size + bytes > budget) {
      bodies.push(current.join(''));
      current = [];
      size = 0;
    }
    current.push(html);
    size += bytes;
  }
  bodies.push(current.join('') || '<p>Aucun message dans ce salon.</p>');
  return bodies.map((body, i) => page(body, i + 1, bodies.length));
}

export function archiveFileName(
  channel: string,
  exportedAt: number,
  part: number,
  total: number,
) {
  const slug =
    channel
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'salon';
  const day = new Date(exportedAt).toISOString().slice(0, 10);
  return `archive-${slug}-${day}${total > 1 ? `-partie${part}` : ''}.html`;
}

export class ChannelArchiver {
  private busy = new Set<string>();

  constructor(private messageContent: boolean) {}

  // Renvoie la ligne de compte rendu du salon.
  private async archive(
    channel: GuildTextBasedChannel,
    recipient: User,
    sender: User,
  ) {
    let sent = 0;
    let total = 0;
    try {
      const { messages, truncated } = await collectMessages(async (before) => [
        ...(await channel.messages.fetch({ limit: 100, before, cache: false }))
          .mapValues(toArchived)
          .values(),
      ]);
      const exportedAt = Date.now();
      const files = renderArchive(
        {
          guild: channel.guild.name,
          channel: channel.name,
          exportedAt,
          truncated,
        },
        messages,
      );
      total = files.length;
      for (const file of files) {
        await recipient.send({
          content: `Copie du salon **#${channel.name}** (${channel.guild.name}), envoyée par ${sender.username}.${total > 1 ? ` Partie ${sent + 1} sur ${total}.` : ''}`,
          files: [
            new AttachmentBuilder(file, {
              name: archiveFileName(channel.name, exportedAt, sent + 1, total),
            }),
          ],
          allowedMentions: { parse: [] },
        });
        sent++;
      }
      return `✅ <#${channel.id}> : ${messages.length.toLocaleString('fr-FR')} messages envoyés${truncated ? ' (copie partielle : les plus anciens dépassent la limite)' : ''}.`;
    } catch (error) {
      if ((error as { code?: unknown }).code === 50007)
        return `❌ <#${channel.id}> : <@${recipient.id}> n’accepte pas les messages privés du bot.`;
      console.error('Archivage : lecture ou envoi impossible.');
      return `❌ <#${channel.id}> : ${sent ? `envoi interrompu après ${sent} fichier(s) sur ${total}` : 'lecture ou envoi impossible, rien n’a été transmis'}.`;
    }
  }

  async handle(interaction: Interaction) {
    if (
      !interaction.isChatInputCommand() ||
      interaction.commandName !== 'archiver'
    )
      return false;
    const refuse = async (content: string) => {
      await interaction.reply({
        content,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
      return true;
    };
    if (
      staffRole(interaction.user.id) !== 'admin' ||
      !interaction.inCachedGuild()
    )
      return refuse('Cette commande est réservée aux administrateurs SoraRNG.');
    if (!this.messageContent)
      return refuse(
        'Archivage impossible : activez « Message Content Intent » dans le portail Discord, puis redémarrez le bot.',
      );
    const recipient = interaction.options.getUser('destinataire', true);
    if (recipient.bot)
      return refuse('Impossible d’envoyer une copie à un bot.');
    const channels = new Map<string, GuildTextBasedChannel>();
    for (const name of channelOptions) {
      const channel = interaction.options.getChannel(
        name,
        name === 'salon',
        channelTypes,
      );
      if (channel) channels.set(channel.id, channel);
    }
    const me = interaction.guild.members.me;
    for (const channel of channels.values()) {
      const needed = [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        // Un fil privé hérite des permissions du salon parent : seul « Gérer
        // les fils » garantit d'y avoir accès.
        ...(channel.type === ChannelType.PrivateThread
          ? [PermissionFlagsBits.ManageThreads]
          : []),
      ];
      if (!channel.permissionsFor(interaction.member)?.has(needed))
        return refuse(`Vous n’avez pas accès à l’historique de ${channel}.`);
      if (!me || !channel.permissionsFor(me)?.has(needed))
        return refuse(
          `Le bot doit pouvoir voir ${channel} et lire son historique.`,
        );
    }
    const guildId = interaction.guildId;
    if (this.busy.has(guildId))
      return refuse('Un archivage est déjà en cours sur ce serveur.');
    this.busy.add(guildId);
    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const lines: string[] = [];
      for (const channel of channels.values())
        lines.push(await this.archive(channel, recipient, interaction.user));
      const report = {
        content: `Archivage pour <@${recipient.id}> :\n${lines.join('\n')}`,
        allowedMentions: { parse: [] as never[] },
      };
      // Après 15 minutes, Discord refuse la réponse : compte rendu en privé.
      await interaction
        .editReply(report)
        .catch(() => interaction.user.send(report))
        .catch(() => {});
    } finally {
      this.busy.delete(guildId);
    }
    return true;
  }
}
