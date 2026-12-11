// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  VoiceLocks,
  lockTarget,
  voiceLockCommand,
  voiceLockOwners,
} from '../../bot/voice-lock';

const OWNER = '100000000000000001';
const OTHER = '100000000000000002';
const TARGET = '200000000000000001';
const GUILD = '300000000000000001';
const VOICE_A = '400000000000000001';
const VOICE_B = '400000000000000002';

function fakeDb() {
  const rows: Record<string, string>[] = [];
  return {
    rows,
    query: vi.fn(async (sql: string, params: string[] = []) => {
      if (sql.startsWith('INSERT')) {
        const i = rows.findIndex(
          (r) => r.guildId === params[0] && r.userId === params[1],
        );
        const row = {
          guildId: params[0],
          userId: params[1],
          channelId: params[2],
        };
        if (i >= 0) rows[i] = row;
        else rows.push(row);
      } else if (sql.startsWith('DELETE')) {
        const i = rows.findIndex(
          (r) => r.guildId === params[0] && r.userId === params[1],
        );
        if (i >= 0) rows.splice(i, 1);
      }
      return { rows };
    }),
  };
}
function fakeState(channelId: string | null, userId = TARGET) {
  const cache = new Map<string, { channelId: string | null }>();
  const state = {
    id: userId,
    channelId,
    guild: { id: GUILD, voiceStates: { cache } },
    setChannel: vi.fn(async () => {}),
  };
  cache.set(userId, state);
  return state;
}
function fakeCommand(
  userId: string,
  sub: string,
  opts: {
    user?: string;
    channel?: string;
    state?: ReturnType<typeof fakeState>;
  } = {},
) {
  return {
    isChatInputCommand: () => true,
    commandName: 'verrou-vocal',
    user: { id: userId },
    guildId: GUILD,
    guild: {
      voiceStates: {
        cache: new Map(opts.state ? [[opts.state.id, opts.state]] : []),
      },
    },
    options: {
      getSubcommand: () => sub,
      getUser: () => ({ id: opts.user ?? TARGET, bot: false }),
      getChannel: () => ({ id: opts.channel ?? VOICE_A }),
    },
    reply: vi.fn<(message: { content: string }) => Promise<void>>(
      async () => {},
    ),
  };
}
const setup = () => {
  const db = fakeDb();
  const locks = new VoiceLocks(
    db as never,
    { guilds: { cache: new Map() } } as never,
    voiceLockOwners({ VOICE_LOCK_OWNER_IDS: OWNER }),
  );
  return { db, locks };
};

describe('verrou vocal', () => {
  it('seul le propriétaire listé peut s’en servir', async () => {
    expect(voiceLockOwners({})).toEqual(new Set());
    expect(voiceLockOwners({ VOICE_LOCK_OWNER_IDS: `${OWNER}, abc` })).toEqual(
      new Set([OWNER]),
    );
    const { db, locks } = setup();
    const cmd = fakeCommand(OTHER, 'poser');
    expect(await locks.handle(cmd as never)).toBe(true);
    expect(cmd.reply.mock.calls[0][0].content).toMatch(/réservée/);
    expect(db.rows).toHaveLength(0);
  });

  it('ne déplace que si le membre est en vocal ailleurs', () => {
    const lock = { guildId: GUILD, userId: TARGET, channelId: VOICE_A };
    expect(lockTarget(lock, VOICE_B)).toBe(VOICE_A);
    expect(lockTarget(lock, VOICE_A)).toBeNull();
    expect(lockTarget(lock, null)).toBeNull();
    expect(lockTarget(undefined, VOICE_B)).toBeNull();
  });

  it('poser, ramener à chaque entrée, lister, retirer', async () => {
    const { db, locks } = setup();
    const already = fakeState(VOICE_B);
    vi.useFakeTimers();
    try {
      await locks.handle(
        fakeCommand(OWNER, 'poser', { state: already }) as never,
      );
      expect(db.rows).toEqual([
        { guildId: GUILD, userId: TARGET, channelId: VOICE_A },
      ]);
      expect(already.setChannel).toHaveBeenCalledWith(VOICE_A, 'Verrou vocal');
      await vi.advanceTimersByTimeAsync(1500);
      const moved = fakeState(VOICE_B);
      await locks.onVoiceState(fakeState(null) as never, moved as never);
      expect(moved.setChannel).toHaveBeenCalledWith(VOICE_A, 'Verrou vocal');
      // Dans le bon salon ou déconnecté : rien à faire.
      const ok = fakeState(VOICE_A);
      await locks.onVoiceState(moved as never, ok as never);
      expect(ok.setChannel).not.toHaveBeenCalled();
      // Un autre membre n'est pas concerné.
      const free = fakeState(VOICE_B, OTHER);
      await locks.onVoiceState(fakeState(null, OTHER) as never, free as never);
      expect(free.setChannel).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
    const list = fakeCommand(OWNER, 'liste');
    await locks.handle(list as never);
    expect(list.reply.mock.calls[0][0].content).toContain(`<@${TARGET}>`);
    await locks.handle(fakeCommand(OWNER, 'retirer') as never);
    expect(db.rows).toHaveLength(0);
    const after = fakeState(VOICE_B);
    await locks.onVoiceState(fakeState(null) as never, after as never);
    expect(after.setChannel).not.toHaveBeenCalled();
  });

  it.each(['connecté', 'déconnecté', 'libéré'])(
    'revérifie un changement rapide quand le membre est %s',
    async (status) => {
      vi.useFakeTimers();
      try {
        const { locks } = setup();
        const first = fakeState(VOICE_B);
        await locks.handle(
          fakeCommand(OWNER, 'poser', { state: first }) as never,
        );
        const latest = fakeState(VOICE_B);
        first.guild.voiceStates.cache.set(TARGET, latest);
        await locks.onVoiceState(fakeState(VOICE_A) as never, latest as never);
        expect(latest.setChannel).not.toHaveBeenCalled();

        if (status === 'déconnecté') latest.channelId = null;
        if (status === 'libéré')
          await locks.handle(fakeCommand(OWNER, 'retirer') as never);

        await vi.advanceTimersByTimeAsync(1500);
        expect(latest.setChannel).toHaveBeenCalledTimes(
          status === 'connecté' ? 1 : 0,
        );
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('commande masquée aux non-administrateurs, hors messages privés', () => {
    const json = voiceLockCommand.toJSON();
    expect(json.name).toBe('verrou-vocal');
    expect(json.default_member_permissions).toBe('8');
    expect(json.options?.map((o) => o.name)).toEqual([
      'poser',
      'retirer',
      'liste',
    ]);
  });
});
