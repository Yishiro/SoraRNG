// Potions de chance : les deux boosts de la boutique, gardés en inventaire et
// bus quand le joueur le souhaite (30 min). Règles validées par le
// propriétaire le 7 décembre 2026 ; cumul des effets demandé le 11 décembre :
// boosts rare et holo ensemble, élixirs entre eux et avec les boosts.
import { addBoost, boosts, type BoostKind } from './boosts';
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
export type ElixirCharges = Partial<Record<Elixir, number>>;
type ElixirHolder = Pick<Player, 'elixir' | 'elixirs' | 'elixirCharges'>;

export const potionNames: Record<PotionKind, string> = {
  rare: `Potion « ${boosts.rare.name} »`,
  holo: `Potion « ${boosts.holo.name} »`,
  'roi-des-cartes': elixirs['roi-des-cartes'].name,
  prisme: elixirs.prisme.name,
};

export function isElixir(kind: unknown): kind is Elixir {
  return typeof kind === 'string' && Object.hasOwn(elixirs, kind);
}

export function elixirChargeCount(
  player: ElixirHolder | undefined,
  kind: Elixir,
) {
  if (player?.elixirCharges) return player.elixirCharges[kind] ?? 0;
  return Number(
    player?.elixir === kind || Boolean(player?.elixirs?.includes(kind)),
  );
}

export function pendingElixirs(player: ElixirHolder | undefined): Elixir[] {
  return elixirKinds.filter((kind) => elixirChargeCount(player, kind) > 0);
}

function writeElixirCharges(player: ElixirHolder, charges: ElixirCharges) {
  delete player.elixir;
  delete player.elixirs;
  if (Object.keys(charges).length) player.elixirCharges = charges;
  else delete player.elixirCharges;
}

export function consumeElixirs(player: ElixirHolder, boosters: number) {
  const uses: ElixirCharges = {};
  const remaining: ElixirCharges = {};
  for (const kind of pendingElixirs(player)) {
    const count = elixirChargeCount(player, kind);
    uses[kind] = Math.min(count, boosters);
    if (count > boosters) remaining[kind] = count - boosters;
  }
  writeElixirCharges(player, remaining);
  return uses;
}

// Effet des élixirs sur un booster. Plusieurs types se cumulent ;
// le Prisme fixe la base holographique à 5 % et le bonus d'une potion
// holographique active s'y ajoute.
export function elixirOdds<
  T extends { rates: number[]; holoRate: number; holoBonus?: number },
>(odds: T, elixir?: Elixir | readonly Elixir[]): T {
  const list: readonly Elixir[] = Array.isArray(elixir)
    ? elixir
    : elixir
      ? [elixir as Elixir]
      : [];
  let result = odds;
  if (list.includes('roi-des-cartes')) {
    const [common, rare, epic, ...high] = result.rates;
    const shifted = high.reduce((sum, rate) => sum + 2 * rate, 0);
    result = {
      ...result,
      rates: [common - shifted, rare, epic, ...high.map((rate) => rate * 3)],
    };
  }
  if (list.includes('prisme'))
    result = { ...result, holoRate: 500 + (odds.holoBonus ?? 0) };
  return result;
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
  player.potions = {
    ...(player.potions ?? {}),
    [k]: potionCount(player, k) - 1,
  };
  if (isElixir(k)) {
    const charges: ElixirCharges = {};
    for (const kind of pendingElixirs(player))
      charges[kind] = elixirChargeCount(player, kind);
    const boosters = (charges[k] ?? 0) + 1;
    writeElixirCharges(player, { ...charges, [k]: boosters });
    return { kind: k, boosters };
  }
  return { kind: k, expiresAt: addBoost(player, k, now) };
}
