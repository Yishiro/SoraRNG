import { holoRate, rates } from './config';

export const boostDuration = 30 * 60 * 1000;
export const boosts = {
  rare: {
    name: 'Éclat rare',
    cost: 1500,
    description: 'Cartes Rares : 5,6 % → 6,6 %',
  },
  holo: {
    name: 'Reflet holographique',
    cost: 1000,
    description: 'Finition holographique : 0,40 % → 0,45 %',
  },
} as const;

export type BoostKind = keyof typeof boosts;
export type Boost = { kind: BoostKind; expiresAt: number };
// Boosts actifs : un par type, cumulables entre eux. `boost` est l'ancien
// champ (un seul boost), relu pour les profils existants.
export type BoostHolder = {
  boost?: Boost;
  boosts?: Partial<Record<BoostKind, number>>;
};
const boostOrder: BoostKind[] = ['rare', 'holo'];

export function activeBoosts(
  source: BoostHolder | Boost | undefined,
  now: number,
): Boost[] {
  // Un boost seul (ancienne forme) est accepté tel quel.
  const holder: BoostHolder | undefined =
    source && 'kind' in source ? { boost: source } : source;
  const until = new Map<BoostKind, number>();
  const add = (kind: BoostKind, expiresAt: number) => {
    if (boostOrder.includes(kind) && expiresAt > now)
      until.set(kind, Math.max(until.get(kind) ?? 0, expiresAt));
  };
  if (holder?.boost) add(holder.boost.kind, holder.boost.expiresAt);
  for (const kind of boostOrder) {
    const expiresAt = holder?.boosts?.[kind];
    if (typeof expiresAt === 'number') add(kind, expiresAt);
  }
  return boostOrder
    .filter((kind) => until.has(kind))
    .map((kind) => ({ kind, expiresAt: until.get(kind)! }));
}

// Active un boost : s'il est déjà actif, sa durée est prolongée de 30 min.
export function addBoost(player: BoostHolder, kind: BoostKind, now: number) {
  const current = activeBoosts(player, now);
  const previous = current.find((b) => b.kind === kind)?.expiresAt ?? now;
  const next: Partial<Record<BoostKind, number>> = {};
  for (const b of current) next[b.kind] = b.expiresAt;
  next[kind] = Math.max(now, previous) + boostDuration;
  player.boosts = next;
  delete player.boost;
  return next[kind]!;
}

// Applique les boosts actifs à des taux de base (standard ou à thème).
export function boostedOdds(
  base: { rates: readonly number[]; holoRate: number },
  holder: BoostHolder | Boost | undefined,
  now: number,
) {
  const actives = activeBoosts(holder, now);
  const has = (kind: BoostKind) => actives.some((b) => b.kind === kind);
  const holoBonus = has('holo') ? 5 : 0;
  return {
    active: actives[0],
    actives,
    rates: has('rare')
      ? [base.rates[0] - 100, base.rates[1] + 100, ...base.rates.slice(2)]
      : [...base.rates],
    holoRate: base.holoRate + holoBonus,
    holoBonus,
  };
}

export function summonOdds(
  holder: BoostHolder | Boost | undefined,
  now: number,
) {
  return boostedOdds({ rates, holoRate }, holder, now);
}
