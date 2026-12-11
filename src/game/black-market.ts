// Marché noir : 6 offres renouvelées chaque jour à minuit (heure de Paris),
// différentes pour chaque joueur, chacune achetable une fois par jour. Prix et taux validés par le propriétaire le 7 décembre 2026.
import type { BoostKind } from './boosts';
import type { Card, Player } from './core';
import { isStandardCardId } from './event-cards';
import { parisDay } from './streak';
import { elixirKinds, elixirs, type PotionKind } from './potions';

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
  | { slot: number; type: 'potion'; kind: PotionKind; price: number };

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

export function playerMarketOffers(
  day: string,
  cards: Card[],
  id: string,
  player?: Player,
) {
  const offers = marketOffers(day, cards, id);
  if (player?.items?.extraDay === day) {
    const offered = new Set(
      offers.flatMap((offer) => (offer.type === 'card' ? [offer.cardId] : [])),
    );
    const extra = marketOffers(
      day,
      cards.filter((card) => !offered.has(card.id)),
      `extra:${id}`,
    ).find((offer) => offer.type === 'card');
    if (extra) offers.push({ ...extra, slot: 6 });
  }
  const elixirRoll = seeded(day, `elixir:${id}`)(20);
  if (elixirRoll < elixirKinds.length) {
    const kind = elixirKinds[elixirRoll];
    offers.push({ slot: 8, type: 'potion', kind, price: elixirs[kind].price });
  }
  return offers;
}

export function reservedOffer(player: Player | undefined, now: number) {
  const reservation = player?.items?.reservation;
  return reservation && reservation.expires > now ? reservation : undefined;
}

export function boughtToday(state: MarketState | undefined, day: string) {
  return new Set(state?.day === day ? state.bought : []);
}

// Prochain renouvellement : minuit, heure de Paris.
export function nextMarketReset(now: number) {
  const day = parisDay(now);
  // Cherche le changement de date locale, y compris les jours de 23 ou 25 h.
  let lower = Math.floor(now / 1000);
  let upper = lower + 26 * 3600;
  while (upper - lower > 1) {
    const midpoint = Math.floor((lower + upper) / 2);
    if (parisDay(midpoint * 1000) === day) lower = midpoint;
    else upper = midpoint;
  }
  return upper * 1000;
}
