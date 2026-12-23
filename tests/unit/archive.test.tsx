// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChannelType, Collection, type AttachmentBuilder } from 'discord.js';
import {
  ChannelArchiver,
  archiveCommand,
  archiveFileName,
  collectMessages,
  renderArchive,
  type ArchivedMessage,
} from '../../bot/archive';

const ADMIN = '111111111111111111';
const OTHER = '222222222222222222';
const TARGET = '333333333333333333';

const msg = (n: number, content = `message ${n}`): ArchivedMessage => ({
  id: String(n),
  author: 'Sora',
  authorId: ADMIN,
  bot: false,
  createdAt: Date.UTC(2026, 11, 24, 12, 0, n),
  edited: false,
  content,
  replyTo: null,
  files: [],
  extras: [],
});
const info = {
  guild: 'SoraRNG',
  channel: 'général',
  exportedAt: Date.UTC(2026, 11, 24),
  truncated: false,
};
// Historique du plus récent au plus ancien, comme l'API Discord.
const pager = (count: number) => async (before: string | undefined) => {
  const start = before ? Number(before) - 1 : count;
  return Array.from({ length: Math.min(100, start) }, (_, i) => msg(start - i));
};

describe('lecture de l’historique', () => {
  it('parcourt toutes les pages et remet dans l’ordre', async () => {
    const { messages, truncated } = await collectMessages(pager(250));
    expect(truncated).toBe(false);
    expect(messages.map((m) => Number(m.id))).toEqual(
      Array.from({ length: 250 }, (_, i) => i + 1),
    );
  });
  it('garde les plus récents au-delà du plafond et le signale', async () => {
    const { messages, truncated } = await collectMessages(pager(250), 150);
    expect(truncated).toBe(true);
    expect(messages).toHaveLength(150);
    expect(messages[0].id).toBe('101');
    expect((await collectMessages(pager(200), 200)).truncated).toBe(false);
  });
});

describe('page HTML', () => {
  it('neutralise le HTML et les liens dangereux', () => {
    const html = renderArchive(info, [
      {
        ...msg(1, '<script>alert(1)</script>'),
        files: [
          { name: 'x', url: 'javascript:alert(1)' },
          { name: 'photo.png', url: 'https://cdn.discordapp.com/photo.png' },
        ],
      },
    ])[0].toString();
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="https://cdn.discordapp.com/photo.png"');
  });
  it('découpe sans perdre de message ni dépasser la taille', () => {
    const messages = Array.from({ length: 200 }, (_, i) =>
      msg(i + 1, `n${i + 1}!${'é'.repeat(300)}`),
    );
    const files = renderArchive(info, messages, 20000);
    expect(files.length).toBeGreaterThan(1);
    expect(files.every((f) => f.length <= 20000)).toBe(true);
    const all = files.map(String).join('');
    expect(messages.every((m) => all.includes(`n${m.id}!`))).toBe(true);
  });
  it('gère un salon vide et nomme le fichier proprement', () => {
    expect(String(renderArchive(info, [])[0])).toContain('Aucun message');
    expect(archiveFileName('🎄-général', info.exportedAt, 1, 1)).toBe(
      'archive-general-2026-12-24.html',
    );
  });
});

function fakeChannel(
  id: string,
  { allowed = [ADMIN, 'bot'], type = ChannelType.GuildText } = {},
) {
  return {
    id,
    type,
    name: `salon-${id}`,
    guild: { name: 'SoraRNG' },
    toString: () => `<#${id}>`,
    permissionsFor: (member: { id: string }) => ({
      has: () => allowed.includes(member.id),
    }),
    messages: {
      fetch: vi.fn(async ({ before }: { before?: string }) =>
        before
          ? new Collection()
          : new Collection([
              [
                '9',
                {
                  id: '9',
                  member: null,
                  author: { id: ADMIN, username: 'sora', bot: false },
                  createdTimestamp: info.exportedAt,
                  editedTimestamp: null,
                  cleanContent: `contenu ${id}`,
                  reference: null,
                  attachments: new Collection(),
                  embeds: [],
                  stickers: new Collection(),
                  poll: null,
                },
              ],
            ]),
      ),
    },
  };
}
type Payload = { content: string; files: AttachmentBuilder[] };
function fakeCommand(
  channels: ReturnType<typeof fakeChannel>[],
  { user = ADMIN, bot = false } = {},
) {
  const send = vi.fn<(payload: Payload) => Promise<void>>(async () => {});
  return {
    send,
    isChatInputCommand: () => true,
    inCachedGuild: () => true,
    commandName: 'archiver',
    user: { id: user, username: 'sora', send: vi.fn(async () => {}) },
    member: { id: user },
    guildId: 'guild',
    guild: { members: { me: { id: 'bot' } } },
    options: {
      getUser: () => ({ id: TARGET, bot, send }),
      getChannel: (name: string) =>
        channels[name === 'salon' ? 0 : Number(name.slice(5)) - 1] ?? null,
    },
    reply: vi.fn<(payload: { content: string }) => Promise<void>>(
      async () => {},
    ),
    deferReply: vi.fn(async () => {}),
    editReply: vi.fn<(payload: { content: string }) => Promise<void>>(
      async () => {},
    ),
  };
}

describe('/archiver', () => {
  beforeEach(() => vi.stubEnv('ADMIN_DISCORD_IDS', ADMIN));
  afterEach(() => vi.unstubAllEnvs());

  it('déclare les options obligatoires en premier', () => {
    const json = archiveCommand.toJSON();
    expect(json.options?.map((o) => o.name)).toEqual([
      'salon',
      'destinataire',
      'salon2',
      'salon3',
      'salon4',
      'salon5',
    ]);
    expect(json.options?.map((o) => !!o.required)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
  it('envoie un fichier par salon, sans doublon', async () => {
    const a = fakeChannel('1');
    const cmd = fakeCommand([a, fakeChannel('2'), a]);
    expect(await new ChannelArchiver(true).handle(cmd as never)).toBe(true);
    expect(cmd.send).toHaveBeenCalledTimes(2);
    expect(String(cmd.send.mock.calls[0][0].files[0].attachment)).toContain(
      'contenu 1',
    );
    expect(cmd.editReply.mock.calls[0][0].content.match(/✅/g)).toHaveLength(2);
  });
  it.each([
    ['non-administrateur', { user: OTHER }, {}, true, /réservée/],
    ['bot destinataire', { bot: true }, {}, true, /à un bot/],
    ['intention absente', {}, {}, false, /Message Content/],
    ['salon interdit à l’auteur', {}, { allowed: ['bot'] }, true, /pas accès/],
    ['salon interdit au bot', {}, { allowed: [ADMIN] }, true, /Le bot doit/],
  ])('refuse : %s', async (_, command, channel, intent, message) => {
    const target = fakeChannel('1', channel);
    const cmd = fakeCommand([target], command);
    await new ChannelArchiver(intent).handle(cmd as never);
    expect(cmd.reply.mock.calls[0][0].content).toMatch(message);
    expect(target.messages.fetch).not.toHaveBeenCalled();
    expect(cmd.send).not.toHaveBeenCalled();
  });
  it('signale des messages privés fermés puis accepte un nouvel essai', async () => {
    const archiver = new ChannelArchiver(true);
    const cmd = fakeCommand([fakeChannel('1')]);
    cmd.send.mockRejectedValueOnce(
      Object.assign(new Error('DM'), { code: 50007 }),
    );
    await archiver.handle(cmd as never);
    expect(cmd.editReply.mock.calls[0][0].content).toMatch(/n’accepte pas/);
    await archiver.handle(cmd as never);
    expect(cmd.editReply.mock.calls[1][0].content).toMatch(/✅/);
  });
});
