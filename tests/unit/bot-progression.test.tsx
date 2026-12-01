// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { questEmbed, userMessage } from '../../bot/progression';
import { emptyActivity, questStatus } from '../../src/game/quests';

describe('bot : quêtes et messages', () => {
  it('liste les quêtes et compte celles à réclamer', () => {
    const quests = questStatus(
      [],
      { ...emptyActivity(), boosters: 99, cards: 999 },
      emptyActivity(),
      new Date('2026-11-18T12:00:00Z'),
    );
    const { embed, ready } = questEmbed(quests, 'daily');
    const json = embed.toJSON();
    expect(json.title).toBe('Quêtes du jour');
    expect(ready.length).toBeGreaterThan(0);
    expect(json.description).toContain(`${ready.length} à réclamer`);
    expect(json.description).toContain('✅');
  });
  it('montre les erreurs métier mais masque les erreurs techniques', () => {
    expect(userMessage(new Error('Quête non disponible'))).toBe(
      'Quête non disponible',
    );
    const pg = Object.assign(new Error('relation "Guild" does not exist'), {
      code: '42P01',
    });
    expect(userMessage(pg)).not.toContain('relation');
    expect(userMessage('boom')).toContain('temporairement indisponible');
  });
});

describe('bot : cadeau au hasard du calendrier', () => {
  it('ouvre un cadeau fermé tiré au hasard, puis le grand cadeau le 24', async () => {
    const { pickAdventGift, adventUnavailable } =
      await import('../../bot/progression');
    const { adventStatus, adventKey } =
      await import('../../src/game/advent-calendar-state');
    const day3 = Date.parse('2026-12-03T10:00:00+01:00');
    const opened = [1, 2].map((g) => adventKey(2026, g));
    const status = adventStatus({ claimed: opened }, day3);
    for (const r of [0, 0.3, 0.99]) {
      const gift = pickAdventGift(status, () => r)!;
      expect(gift).toBeGreaterThanOrEqual(3);
      expect(gift).toBeLessThanOrEqual(23);
    }
    // Le cadeau du jour déjà pris : rien à ouvrir, message clair.
    const used = adventStatus(
      { claimed: [1, 2, 3].map((g) => adventKey(2026, g)) },
      day3,
    );
    expect(pickAdventGift(used)).toBeNull();
    expect(adventUnavailable(used)).toMatch(/revenez demain/);
    // Avant décembre : fermé.
    const nov = adventStatus(
      { claimed: [] },
      Date.parse('2026-11-30T10:00:00+01:00'),
    );
    expect(pickAdventGift(nov)).toBeNull();
    expect(adventUnavailable(nov)).toMatch(/1er décembre/);
    // Le 24, tout ouvert sauf le grand cadeau : c'est lui qui sort.
    const all = Array.from({ length: 23 }, (_, i) => adventKey(2026, i + 1));
    const xmas = adventStatus(
      { claimed: all },
      Date.parse('2026-12-24T10:00:00+01:00'),
    );
    expect(pickAdventGift(xmas)).toBe(24);
  });

  it('/cadeau : un administrateur tire parmi tous les cadeaux fermés', async () => {
    const { pickAdventGift } = await import('../../bot/progression');
    const { adventStatus, adventKey } =
      await import('../../src/game/advent-calendar-state');
    const day2 = Date.parse('2026-12-02T10:00:00+01:00');
    const opened = [1, 2].map((g) => adventKey(2026, g));
    const status = adventStatus({ claimed: opened }, day2);
    expect(pickAdventGift(status)).toBeNull();
    expect(pickAdventGift(status, () => 0.999, true)).toBe(24);
    expect(pickAdventGift(status, () => 0, true)).toBe(3);
    const all = Array.from({ length: 24 }, (_, i) => adventKey(2026, i + 1));
    expect(
      pickAdventGift(adventStatus({ claimed: all }, day2), Math.random, true),
    ).toBeNull();
  });
});
