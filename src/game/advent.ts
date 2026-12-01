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
  // Cadeaux 1 à 23 (au choix), puis le grand cadeau du 24.
  rewards: [
    r(1000),
    r(1000, 0, 10),
    r(1500),
    r(1500, 0, 10),
    r(2000),
    r(0, 2),
    r(2000),
    r(2000, 0, 20),
    r(2500),
    r(2500, 0, 20),
    r(3000),
    r(0, 4),
    r(3000),
    r(3000, 0, 30),
    r(3500),
    r(3500, 0, 30),
    r(4000),
    r(0, 4),
    r(4000),
    r(4000, 0, 40),
    r(5000),
    r(5000, 0, 40),
    r(6000),
    r(10000, 6, 50),
  ] as AdventReward[],
};

export function openAdventGift(
  player: Player,
  gift: unknown,
  now: number,
  year = adventYear,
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
  if (status.closed) throw new Error('Les cadeaux de Noël sont terminés.');
  if (n === grandGift) {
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
