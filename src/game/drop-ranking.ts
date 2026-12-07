// Classement des meilleurs drops : total de points des cartes tirées dans
// les boosters pendant la période du Booster hivernal, en deux listes
// (boosters normaux, Booster hivernal). Barème des saisons, holo ×2.
// Le top 3 est récompensé par le propriétaire à la fin de la période.
import { rarities } from './config';
import { seasonPointRules } from './seasons';
import { themedBoosters } from './themed-boosters';

const winter = themedBoosters.find((b) => b.id === 'hiver-2026')!;

export const dropRanking = {
  start: winter.start,
  end: winter.end,
  booster: winter.id,
  holoMultiplier: 2,
  standardModes: ['single', 'multi', 'ticket'],
  winterModes: ['themed', 'themed-multi'],
};

export function dropPoints(rarity: string, holo: boolean) {
  const index = rarities.indexOf(rarity as (typeof rarities)[number]);
  const base = seasonPointRules.rarity[index] ?? 1;
  return holo ? base * dropRanking.holoMultiplier : base;
}
