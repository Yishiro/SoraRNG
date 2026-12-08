// Marché noir : 6 offres renouvelées chaque jour à minuit (heure de Paris),
// différentes pour chaque joueur, chacune achetable une fois par jour. Prix et taux validés par le propriétaire le 7 décembre 2026.
import type { BoostKind } from './boosts';
import type { Card } from './core';
import { isStandardCardId } from './event-cards';

export const blackMarket = {
  cardOffers: 3,
  // Tirage d'une offre de carte, sur 10 000.
  odds: { rare: 7500, legendary: 2200, holo: 300 },
  prices: { Rare: 3000, Légendaire: 25000 } as Record<string, number>,
  holoMultiplier: 4,
  fragments: { amount: 20, price: 800 },
  potions: { rare: 1200, holo: 900 } as Record<BoostKind, number>,
};

export type MarketOffer =
  | { slot: number; type: 'card'; cardId: string; holo: boolean; price: number }
  | { slot: number; type: 'fragments'; amount: number; price: number }
  | { slot: number; type: 'potion'; kind: BoostKind; price: number };

// Aléa déterministe à partir du jour et du joueur : chacun a son étal, et le
// serveur retrouve exactement celui que le joueur voit.
function seeded(day: string, playerId: string) {
  let h = 2166136261;
  for (const ch of `marche-noir:${day}:${playerId}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return (max: number) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
  };
}

export function cardPrice(card: Pick<Card, 'rarity'>, holo: boolean) {
  const base = blackMarket.prices[card.rarity];
  if (!base) throw new Error('Carte absente du marché noir.');
  return holo ? base * blackMarket.holoMultiplier : base;
}

export function marketOffers(
  day: string,
  cards: Card[],
  playerId: string,
): MarketOffer[] {
  const rng = seeded(day, playerId);
  const base = cards.filter((c) => isStandardCardId(c.id));
  const rares = base.filter((c) => c.rarity === 'Rare');
  const legendaries = base.filter((c) => c.rarity === 'Légendaire');
  const offers: MarketOffer[] = [];
  const taken = new Set<string>();
  const pick = (pool: Card[]) => {
    const free = pool.filter((c) => !taken.has(c.id));
    const card = (free.length ? free : pool)[
      rng((free.length ? free : pool).length)
    ];
    taken.add(card.id);
    return card;
  };
  if (rares.length && legendaries.length)
    for (let slot = 0; slot < blackMarket.cardOffers; slot++) {
      const roll = rng(10000);
      const holo = roll >= blackMarket.odds.rare + blackMarket.odds.legendary;
      // Une carte holographique est une Rare ou une Légendaire, dans les
      // mêmes proportions que les offres ordinaires.
      const legendary = holo
        ? rng(blackMarket.odds.rare + blackMarket.odds.legendary) >=
          blackMarket.odds.rare
        : roll >= blackMarket.odds.rare;
      const card = pick(legendary ? legendaries : rares);
      offers.push({
        slot,
        type: 'card',
        cardId: card.id,
        holo,
        price: cardPrice(card, holo),
      });
    }
  const next = offers.length;
  offers.push({
    slot: next,
    type: 'fragments',
    amount: blackMarket.fragments.amount,
    price: blackMarket.fragments.price,
  });
  offers.push({
    slot: next + 1,
    type: 'potion',
    kind: 'rare',
    price: blackMarket.potions.rare,
  });
  offers.push({
    slot: next + 2,
    type: 'potion',
    kind: 'holo',
    price: blackMarket.potions.holo,
  });
  return offers;
}

export type MarketState = { day: string; bought: number[] };

export function boughtToday(state: MarketState | undefined, day: string) {
  return new Set(state?.day === day ? state.bought : []);
}

// Prochain renouvellement : minuit, heure de Paris.
export function nextMarketReset(now: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const elapsed =
    (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000;
  return now - elapsed + 86400000;
}
