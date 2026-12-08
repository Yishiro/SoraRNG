// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { initialPlayer, type Player } from '../../src/game/core';
import { rankWealth, rankWinterCollection } from '../../src/game/rankings';
import { rankingLines } from '../../bot/progression';

const copy = (cardId: string, holo = false) => ({
  id: `${cardId}-${holo}`,
  cardId,
  holo,
  level: 1,
  awakening: 0,
  locked: false,
  favorite: false,
});
const player = (id: string, state: Partial<Player>) => ({
  id,
  name: `Joueur ${id}`,
  state: { ...initialPlayer(), ...state },
});

describe('classement de la collection hivernale', () => {
  it('cartes d’hiver distinctes, puis holo ; ignore les cartes de base', () => {
    const rows = rankWinterCollection([
      player('a', {
        discoveries: ['KH-151', 'KH-152', 'KH-001', 'KH-002'],
        copies: [copy('KH-153'), copy('KH-151')],
      }),
      player('b', {
        discoveries: ['KH-160', 'KH-161'],
        copies: [copy('KH-188', true)],
      }),
      player('c', { discoveries: ['KH-001', 'KH-050'] }),
      player('d', { copies: [copy('KH-170'), copy('KH-171'), copy('KH-172')] }),
    ]);
    expect(rows.map((r) => r.id)).toEqual(['b', 'a', 'd']);
    expect(rows[0]).toMatchObject({ value: 3, holos: 1, total: 39 });
    expect(rows[1]).toMatchObject({ value: 3, holos: 0 });
  });
});

describe('classement du top Munny', () => {
  it('fortune = porte-monnaie + épargne, intérêts compris', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    const rows = rankWealth(
      [
        player('a', { munny: 5000 }),
        player('b', {
          munny: 1000,
          finance: {
            claims: {},
            bank: { micros: String(10_000 * 1_000_000), at: now },
            reserved: 0,
            liability: 0,
          },
        }),
        player('c', { munny: 0 }),
      ],
      now,
    );
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
    expect(rows[0]).toMatchObject({ wallet: 1000, bank: 10000, value: 11000 });
    // Les intérêts s'accumulent avec le temps.
    const later = rankWealth(
      [
        player('b', {
          munny: 0,
          finance: {
            claims: {},
            bank: { micros: String(10_000 * 1_000_000), at: now },
            reserved: 0,
            liability: 0,
          },
        }),
      ],
      now + 30 * 86400000,
    );
    expect(later[0].bank).toBeGreaterThan(10000);
  });
});

describe('bot : /classement', () => {
  it('top 10 avec médailles et rang du joueur', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      id: String(i),
      name: `P${i}`,
      text: `${100 - i} pts`,
    }));
    const { top, mine } = rankingLines(rows, '11');
    expect(top).toHaveLength(10);
    expect(top[0]).toContain('🥇');
    expect(top[3]).toContain('**4.**');
    expect(mine).toContain('**12e**');
    expect(rankingLines(rows, 'x').mine).toContain('pas encore classé');
  });
});
