import type { Player } from './core';
import {
  adventKey,
  adventStatus,
  adventYear,
  grandGift,
} from './advent-calendar-state';

export type AdventReward = {
  munny: number;
  tickets: number;
  fragments: number;
};

const r = (munny: number, tickets = 0, fragments = 0): AdventReward => ({
  munny,
  tickets,
  fragments,
});

export type AdventClaim = AdventReward & { gift: number };

export const advent = {
  // Récompense fixe de chaque cadeau : cadeau N → rewards[N - 1]. Les 23
  // cadeaux du sapin sont volontairement mélangés (aucune suite logique) ;
  // le grand cadeau du 24 reste le plus gros. Totaux inchangés.
  rewards: [
    r(3000, 0, 30), // 1
    r(1000), // 2
    r(0, 4), // 3
    r(5000), // 4
    r(1500, 0, 10), // 5
    r(2500), // 6
    r(4000, 0, 40), // 7
    r(1000, 0, 10), // 8
    r(6000), // 9
    r(2000, 0, 20), // 10
    r(0, 2), // 11
    r(3500), // 12
    r(1500), // 13
    r(4000), // 14
    r(2000), // 15
    r(5000, 0, 40), // 16
    r(2500, 0, 20), // 17
    r(0, 4), // 18
    r(3000), // 19
    r(2000), // 20
    r(3500, 0, 30), // 21
    r(3000), // 22
    r(4000), // 23
    r(10000, 6, 50), // 24 : grand cadeau
  ] as AdventReward[],
};

export function openAdventGift(
  player: Player,
  gift: unknown,
  now: number,
  year = adventYear,
  // Administrateurs : aucun délai (jour, rattrapage, 24 décembre, clôture).
  // Chaque cadeau ne s'ouvre toujours qu'une fois.
  options: { unlimited?: boolean } = {},
) {
  if (
    !Number.isInteger(gift) ||
    (gift as number) < 1 ||
    (gift as number) > grandGift
  )
    throw new Error('Cadeau invalide.');
  const status = adventStatus(player, now, year);
  const n = gift as number;
  const chosen = n === grandGift ? status.grand : status.regular[n - 1];
  if (chosen.opened) throw new Error('Ce cadeau est déjà ouvert.');
  if (options.unlimited) {
    // Pas de condition de date pour un administrateur.
  } else if (status.closed) {
    throw new Error('Les cadeaux de Noël sont terminés.');
  } else if (n === grandGift) {
    if (!status.grand.claimable)
      throw new Error('Le grand cadeau s’ouvre le 24 décembre.');
  } else if (status.available <= 0)
    throw new Error(
      status.reached === 0
        ? 'Les cadeaux s’ouvrent à partir du 1er décembre.'
        : 'Vous avez ouvert le cadeau du jour : revenez demain.',
    );
  const reward = advent.rewards[n - 1];
  player.claimed.push(adventKey(year, n));
  player.munny += reward.munny;
  player.tickets += reward.tickets;
  player.fragments += reward.fragments;
  return { gift: n, ...reward };
}

export const adventTotal = advent.rewards.reduce(
  (sum, x) => ({
    munny: sum.munny + x.munny,
    tickets: sum.tickets + x.tickets,
    fragments: sum.fragments + x.fragments,
  }),
  { munny: 0, tickets: 0, fragments: 0 },
);
