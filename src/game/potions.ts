// Potions de chance : les deux boosts de la boutique, gardés en inventaire et
// bus quand le joueur le souhaite (30 min, un seul effet actif à la fois).
// Règles validées par le propriétaire le 7 décembre 2026.
import { boostDuration, boosts, summonOdds, type BoostKind } from './boosts';
import type { Player } from './core';

const ordinaryPotions = ['rare', 'holo'] as const satisfies BoostKind[];
export const elixirs = {
  'roi-des-cartes': {
    name: 'Élixir du Roi des cartes',
    description:
      'Triple les chances de Légendaire, Mythique et Secrète. La différence est retirée au taux Commun.',
    price: 6000,
  },
  prisme: {
    name: 'Élixir du Prisme',
    description:
      'Passe à 5 % de chance holographique par carte, soit 22,6 % de chance d’au moins une holographique sur cinq cartes.',
    price: 4500,
  },
} as const;
export type Elixir = keyof typeof elixirs;
export const elixirKinds = ['roi-des-cartes', 'prisme'] as const;
export type PotionKind = BoostKind | Elixir;
export type Potions = Partial<Record<PotionKind, number>>;

export const potionNames: Record<PotionKind, string> = {
  rare: `Potion « ${boosts.rare.name} »`,
  holo: `Potion « ${boosts.holo.name} »`,
  'roi-des-cartes': elixirs['roi-des-cartes'].name,
  prisme: elixirs.prisme.name,
};

export function isElixir(kind: unknown): kind is Elixir {
  return typeof kind === 'string' && Object.hasOwn(elixirs, kind);
}

export function elixirOdds<T extends { rates: number[]; holoRate: number }>(
  odds: T,
  elixir?: Elixir,
): T {
  if (elixir === 'prisme') return { ...odds, holoRate: 500 };
  if (elixir !== 'roi-des-cartes') return odds;
  const [common, rare, epic, ...high] = odds.rates;
  const shifted = high.reduce((sum, rate) => sum + 2 * rate, 0);
  return {
    ...odds,
    rates: [common - shifted, rare, epic, ...high.map((rate) => rate * 3)],
  };
}

// Chance, par booster ouvert, d'y trouver une potion en plus des 5 cartes
// (sur 10 000 : 5 %). Le type de potion est tiré à pile ou face.
export const potionDropPer10000 = 500;

export function potionCount(player: Pick<Player, 'potions'>, kind: PotionKind) {
  return Math.max(0, Math.floor(player.potions?.[kind] ?? 0));
}

export function addPotions(player: Player, kinds: PotionKind[]) {
  if (!kinds.length) return;
  const potions = { ...(player.potions ?? {}) };
  for (const kind of kinds) potions[kind] = (potions[kind] ?? 0) + 1;
  player.potions = potions;
}

// Tirage des potions bonus d'une ouverture : un essai par booster.
export function rollPotions(
  boosters: number,
  rng: (max: number) => number,
): BoostKind[] {
  const found: BoostKind[] = [];
  for (let i = 0; i < boosters; i++)
    if (rng(10000) < potionDropPer10000) found.push(ordinaryPotions[rng(2)]);
  return found;
}

export function drinkPotion(player: Player, kind: unknown, now: number) {
  if (kind !== 'rare' && kind !== 'holo' && !isElixir(kind))
    throw new Error('Potion inconnue.');
  const k = kind;
  if (potionCount(player, k) < 1)
    throw new Error('Vous n’avez pas cette potion.');
  if (summonOdds(player.boost, now).active)
    throw new Error(
      'Un boost est déjà actif. Attendez sa fin avant de boire une potion.',
    );
  if (player.elixir)
    throw new Error('Un élixir est déjà prêt pour votre prochain booster.');
  player.potions = {
    ...(player.potions ?? {}),
    [k]: potionCount(player, k) - 1,
  };
  if (isElixir(k)) {
    player.elixir = k;
    return { kind: k, boosters: 1 };
  }
  player.boost = { kind: k, expiresAt: now + boostDuration };
  return { kind: k, expiresAt: player.boost.expiresAt };
}
