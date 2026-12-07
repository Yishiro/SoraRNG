// Potions de chance : les deux boosts de la boutique, gardés en inventaire et
// bus quand le joueur le souhaite (30 min, un seul effet actif à la fois).
// Règles validées par le propriétaire le 7 décembre 2026.
import { boostDuration, boosts, summonOdds, type BoostKind } from './boosts';
import type { Player } from './core';

export const potionKinds = ['rare', 'holo'] as const satisfies BoostKind[];
export type Potions = Partial<Record<BoostKind, number>>;

export const potionNames: Record<BoostKind, string> = {
  rare: `Potion « ${boosts.rare.name} »`,
  holo: `Potion « ${boosts.holo.name} »`,
};

// Chance, par booster ouvert, d'y trouver une potion en plus des 5 cartes
// (sur 10 000 : 5 %). Le type de potion est tiré à pile ou face.
export const potionDropPer10000 = 500;

export function potionCount(player: Pick<Player, 'potions'>, kind: BoostKind) {
  return Math.max(0, Math.floor(player.potions?.[kind] ?? 0));
}

export function addPotions(player: Player, kinds: BoostKind[]) {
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
    if (rng(10000) < potionDropPer10000) found.push(potionKinds[rng(2)]);
  return found;
}

export function drinkPotion(player: Player, kind: unknown, now: number) {
  if (!potionKinds.includes(kind as BoostKind))
    throw new Error('Potion inconnue.');
  const k = kind as BoostKind;
  if (potionCount(player, k) < 1)
    throw new Error('Vous n’avez pas cette potion.');
  if (summonOdds(player.boost, now).active)
    throw new Error(
      'Un boost est déjà actif. Attendez sa fin avant de boire une potion.',
    );
  player.potions = {
    ...(player.potions ?? {}),
    [k]: potionCount(player, k) - 1,
  };
  player.boost = { kind: k, expiresAt: now + boostDuration };
  return { kind: k, expiresAt: player.boost.expiresAt };
}
