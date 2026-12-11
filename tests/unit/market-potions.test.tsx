// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { initialPlayer } from '../../src/game/core';
import { liveCatalog, parseSourceCatalog } from '../../src/game/catalog';
import {
  blackMarket,
  boughtToday,
  marketOffers,
  nextMarketReset,
} from '../../src/game/black-market';
import {
  consumeElixirs,
  drinkPotion,
  elixirOdds,
  pendingElixirs,
  potionCount,
  potionDropPer10000,
  rollPotions,
} from '../../src/game/potions';
import { summonOdds } from '../../src/game/boosts';
import { dropPoints } from '../../src/game/drop-ranking';
import { isStandardCardId } from '../../src/game/event-cards';

const cards = liveCatalog(
  parseSourceCatalog(
    JSON.parse(readFileSync('data/kingdom_hearts_catalogue_150.json', 'utf8')),
  ).cards,
);
const at = (iso: string) => Date.parse(iso);
const P1 = '100000000000000001';
const P2 = '100000000000000002';

describe('marché noir', () => {
  it('6 offres par jour, identiques pour tous, renouvelées chaque jour', () => {
    const a = marketOffers('2026-12-07', cards, P1);
    expect(a).toHaveLength(6);
    expect(marketOffers('2026-12-07', cards, P1)).toEqual(a);
    expect(marketOffers('2026-12-08', cards, P1)).not.toEqual(a);
    const cardOffers = a.filter((o) => o.type === 'card');
    expect(cardOffers).toHaveLength(3);
    expect(new Set(cardOffers.map((o) => o.cardId)).size).toBe(3);
    expect(a.find((o) => o.type === 'fragments')).toMatchObject({
      amount: 20,
      price: 800,
    });
    expect(a.filter((o) => o.type === 'potion').map((o) => o.price)).toEqual([
      1200, 900,
    ]);
  });

  it('chaque joueur a son propre étal du jour', () => {
    const day = '2026-12-08';
    const cardsOf = (id: string) =>
      marketOffers(day, cards, id)
        .filter((o) => o.type === 'card')
        .map((o) => (o.type === 'card' ? o.cardId : ''));
    expect(cardsOf(P1)).toEqual(cardsOf(P1));
    expect(cardsOf(P1)).not.toEqual(cardsOf(P2));
    // Sur 30 joueurs, les étals varient largement.
    const stalls = new Set(
      Array.from({ length: 30 }, (_, i) =>
        cardsOf(`1000000000000001${i + 10}`).join(),
      ),
    );
    expect(stalls.size).toBeGreaterThan(25);
  });

  it('cartes Rares ou Légendaires de base, holo très rare et prix ×4', () => {
    let holo = 0;
    let legendary = 0;
    let total = 0;
    for (let d = 0; d < 1500; d++) {
      const day = new Date(Date.UTC(2027, 0, 1) + d * 86400000)
        .toISOString()
        .slice(0, 10);
      for (const o of marketOffers(day, cards, P1)) {
        if (o.type !== 'card') continue;
        const card = cards.find((c) => c.id === o.cardId)!;
        expect(isStandardCardId(card.id)).toBe(true);
        expect(['Rare', 'Légendaire']).toContain(card.rarity);
        const base = blackMarket.prices[card.rarity];
        expect(o.price).toBe(o.holo ? base * 4 : base);
        total++;
        if (o.holo) holo++;
        if (card.rarity === 'Légendaire') legendary++;
      }
    }
    // 3 % de holo et environ 23 % de Légendaires (dont une part des holo).
    expect(holo / total).toBeGreaterThan(0.015);
    expect(holo / total).toBeLessThan(0.045);
    expect(legendary / total).toBeGreaterThan(0.18);
    expect(legendary / total).toBeLessThan(0.28);
  });

  it('les achats du jour s’effacent le lendemain ; minuit heure de Paris', () => {
    expect(
      boughtToday({ day: '2026-12-07', bought: [1] }, '2026-12-07'),
    ).toEqual(new Set([1]));
    expect(
      boughtToday({ day: '2026-12-07', bought: [1] }, '2026-12-08').size,
    ).toBe(0);
    expect(nextMarketReset(at('2026-12-07T22:30:00+01:00'))).toBe(
      at('2026-12-08T00:00:00+01:00'),
    );
  });

  it.each([
    ['2026-03-29T00:00:00+01:00', '2026-03-30T00:00:00+02:00'],
    ['2026-10-25T00:00:00+02:00', '2026-10-26T00:00:00+01:00'],
    ['2026-10-25T02:30:00+02:00', '2026-10-26T00:00:00+01:00'],
    ['2026-10-25T23:59:59.999+01:00', '2026-10-26T00:00:00+01:00'],
  ])('à %s, le prochain renouvellement est à %s', (now, reset) => {
    expect(nextMarketReset(at(now))).toBe(at(reset));
  });
});

describe('potions de chance', () => {
  it('environ une potion pour 20 boosters', () => {
    let seed = 7;
    const rng = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * max);
    };
    const found = rollPotions(20000, rng);
    expect(potionDropPer10000).toBe(500);
    expect(found.length / 20000).toBeGreaterThan(0.04);
    expect(found.length / 20000).toBeLessThan(0.06);
    expect(new Set(found)).toEqual(new Set(['rare', 'holo']));
  });

  it('boire une potion active le boost 30 min ; les effets se cumulent', () => {
    const p = {
      ...initialPlayer(),
      potions: { rare: 2, holo: 1, prisme: 1, 'roi-des-cartes': 2 },
    };
    const now = at('2026-12-07T10:00:00+01:00');
    expect(() => drinkPotion(p, 'feu', now)).toThrow(/inconnue/);
    drinkPotion(p, 'rare', now);
    expect(p.boosts).toEqual({ rare: now + 30 * 60000 });
    expect(potionCount(p, 'rare')).toBe(1);
    // Même boost : la durée est prolongée de 30 min.
    drinkPotion(p, 'rare', now + 60000);
    expect(p.boosts).toEqual({ rare: now + 60 * 60000 });
    // Autre boost et élixirs : cumulés.
    drinkPotion(p, 'holo', now + 60000);
    drinkPotion(p, 'prisme', now + 60000);
    drinkPotion(p, 'roi-des-cartes', now + 60000);
    expect(p.boosts).toEqual({
      rare: now + 60 * 60000,
      holo: now + 31 * 60000,
    });
    expect(pendingElixirs(p)).toEqual(['roi-des-cartes', 'prisme']);
    expect(drinkPotion(p, 'roi-des-cartes', now)).toEqual({
      kind: 'roi-des-cartes',
      boosters: 2,
    });
    expect(potionCount(p, 'roi-des-cartes')).toBe(0);
    expect(() => drinkPotion(p, 'holo', now)).toThrow(/pas cette potion/);
    const odds = elixirOdds(summonOdds(p, now + 60000), pendingElixirs(p));
    // Prisme 5 % + potion holo 0,05 point = 5,05 % ; Roi des cartes ×3 et
    // Éclat rare +1 point se cumulent aussi.
    expect(odds.holoRate).toBe(505);
    expect(odds.rates).toEqual([8580, 660, 280, 360, 108, 12]);
    expect(odds.rates.reduce((a, b) => a + b, 0)).toBe(10000);
  });

  it('l’ancien format à un seul boost ou élixir reste lu', () => {
    const now = at('2026-12-07T10:00:00+01:00');
    const p = {
      ...initialPlayer(),
      boost: { kind: 'holo' as const, expiresAt: now + 60000 },
      elixir: 'prisme' as const,
      potions: { rare: 1 },
    };
    expect(summonOdds(p, now).actives.map((b) => b.kind)).toEqual(['holo']);
    expect(pendingElixirs(p)).toEqual(['prisme']);
    drinkPotion(p, 'rare', now);
    expect(p.boost).toBeUndefined();
    expect(p.boosts).toEqual({ holo: now + 60000, rare: now + 30 * 60000 });
  });

  it('conserve les charges excédentaires et reprend les élixirs déjà en attente', () => {
    const p = initialPlayer();
    p.elixir = 'prisme';
    p.elixirs = ['prisme', 'roi-des-cartes'];
    p.potions = { 'roi-des-cartes': 2 };
    drinkPotion(p, 'roi-des-cartes', 0);
    drinkPotion(p, 'roi-des-cartes', 0);
    expect(consumeElixirs(p, 2)).toEqual({ 'roi-des-cartes': 2, prisme: 1 });
    expect(p.elixirCharges).toEqual({ 'roi-des-cartes': 1 });
    expect(p.elixirs).toBeUndefined();
    expect(p.elixir).toBeUndefined();
    expect(consumeElixirs(p, 10)).toEqual({ 'roi-des-cartes': 1 });
    expect(p.elixirCharges).toBeUndefined();
  });
});

describe('classement des drops', () => {
  it('barème des saisons, holo ×2', () => {
    expect(dropPoints('Commun', false)).toBe(1);
    expect(dropPoints('Légendaire', false)).toBe(10);
    expect(dropPoints('Secret', true)).toBe(120);
  });
});
