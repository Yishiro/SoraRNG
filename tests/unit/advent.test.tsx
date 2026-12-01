// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { initialPlayer } from '../../src/game/core';
import { advent, adventTotal, openAdventGift } from '../../src/game/advent';
import { adventStatus, grandGift } from '../../src/game/advent-calendar-state';

const at = (iso: string) => Date.parse(iso);

describe('cadeaux de Noël', () => {
  it('23 cadeaux et un grand cadeau, le plus gros', () => {
    expect(advent.rewards).toHaveLength(24);
    const status = adventStatus(
      initialPlayer(),
      at('2026-12-01T10:00:00+01:00'),
    );
    expect(status.regular[0]).toEqual({ gift: 1, opened: false });
    expect(status.grand).toEqual({ gift: 24, opened: false, claimable: false });
    expect(adventTotal).toEqual({ munny: 70_000, tickets: 16, fragments: 250 });
    const grand = advent.rewards[grandGift - 1];
    for (const r of advent.rewards.slice(0, 23)) {
      expect(grand.munny).toBeGreaterThan(r.munny);
      expect(grand.tickets).toBeGreaterThanOrEqual(r.tickets);
      expect(grand.fragments).toBeGreaterThanOrEqual(r.fragments);
    }
  });

  it('chaque cadeau a sa récompense fixe, sans suite logique', () => {
    const munny = advent.rewards.slice(0, 23).map((r) => r.munny);
    // Ni croissant ni décroissant : l'ordre des cadeaux ne trahit rien.
    expect(munny).not.toEqual([...munny].sort((a, b) => a - b));
    expect(munny).not.toEqual([...munny].sort((a, b) => b - a));
    // La même récompense pour un même cadeau, à chaque ouverture.
    const day = at('2026-12-02T10:00:00+01:00');
    const a = openAdventGift(initialPlayer(), 9, day);
    const b = openAdventGift(initialPlayer(), 9, day);
    expect(a).toEqual(b);
    expect(a).toMatchObject(advent.rewards[8]);
  });

  it('n’ouvre rien avant le 1er décembre, heure de Paris', () => {
    const p = initialPlayer();
    const before = at('2026-11-30T22:30:00Z');
    expect(adventStatus(p, before).available).toBe(0);
    expect(() => openAdventGift(p, 5, before)).toThrow(/1er décembre/);
    const result = openAdventGift(p, 17, at('2026-11-30T23:30:00Z'));
    expect(result).toMatchObject({ gift: 17, ...advent.rewards[16] });
  });

  it('un cadeau au choix par jour, jours manqués rattrapables', () => {
    const p = initialPlayer();
    const start = p.munny;
    const day1 = at('2026-12-01T10:00:00+01:00');
    openAdventGift(p, 23, day1);
    expect(p.munny).toBe(start + advent.rewards[22].munny);
    expect(() => openAdventGift(p, 4, day1)).toThrow(/revenez demain/);
    expect(() => openAdventGift(p, 23, day1)).toThrow(/déjà ouvert/);
    // Le 5 : quatre jours de plus, quatre cadeaux à choisir.
    const day5 = at('2026-12-05T10:00:00+01:00');
    expect(adventStatus(p, day5).available).toBe(4);
    for (const g of [2, 9, 14, 20]) openAdventGift(p, g, day5);
    expect(adventStatus(p, day5).available).toBe(0);
    expect(() => openAdventGift(p, 0, day5)).toThrow(/invalide/);
    expect(() => openAdventGift(p, '3', day5)).toThrow(/invalide/);
  });

  it('le grand cadeau est à part et attend le 24', () => {
    const p = initialPlayer();
    const day23 = at('2026-12-23T22:00:00+01:00');
    expect(adventStatus(p, day23).available).toBe(23);
    expect(() => openAdventGift(p, grandGift, day23)).toThrow(/24 décembre/);
    const day24 = at('2026-12-24T08:00:00+01:00');
    expect(adventStatus(p, day24).available).toBe(23);
    const before = p.tickets;
    openAdventGift(p, grandGift, day24);
    expect(p.tickets).toBe(before + advent.rewards[23].tickets);
    expect(adventStatus(p, day24).grand.opened).toBe(true);
  });

  it('se rattrape jusqu’au 31 décembre puis ferme', () => {
    const p = initialPlayer();
    const last = adventStatus(p, at('2026-12-31T20:00:00+01:00'));
    expect(last.available).toBe(23);
    expect(last.grand.claimable).toBe(true);
    const closed = adventStatus(p, at('2027-01-01T10:00:00+01:00'));
    expect(closed.available).toBe(0);
    expect(closed.grand.claimable).toBe(false);
    expect(() => openAdventGift(p, 1, at('2027-01-01T10:00:00+01:00'))).toThrow(
      /terminés/,
    );
  });

  it('un administrateur ouvre autant de cadeaux qu’il veut, une fois chacun', () => {
    const p = initialPlayer();
    const day2 = at('2026-12-02T10:00:00+01:00');
    const admin = { unlimited: true };
    for (let g = 1; g <= 24; g++) openAdventGift(p, g, day2, undefined, admin);
    expect(adventStatus(p, day2).openedTotal).toBe(24);
    expect(p.munny).toBe(adventTotal.munny);
    expect(() => openAdventGift(p, 5, day2, undefined, admin)).toThrow(
      /déjà ouvert/,
    );
    // Sans le mode administrateur, la règle d'un cadeau par jour s'applique.
    const q = initialPlayer();
    openAdventGift(q, 1, day2);
    openAdventGift(q, 2, day2);
    expect(() => openAdventGift(q, 3, day2)).toThrow(/revenez demain/);
    expect(() => openAdventGift(q, grandGift, day2)).toThrow(/24 décembre/);
  });
});
