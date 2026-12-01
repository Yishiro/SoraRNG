// Cadeaux de Noël (calendrier de l'Avent) : 23 cadeaux au pied du sapin et un
// grand cadeau à part. Chaque jour du 1er au 23 décembre (jours de Paris)
// donne droit à un cadeau, au choix parmi ceux qui restent ; les jours manqués
// se rattrapent jusqu'au 31 décembre. Le grand cadeau ne s'ouvre qu'à partir
// du 24 décembre.
//
// Visibilité : réservé à l'équipe (administrateurs et modérateurs) tant que
// `public` vaut false. Récompenses proposées, à valider par le propriétaire
// avant l'ouverture à tous.
import type { Player } from './core';
import { parisDay } from './streak';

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

export const grandGift = 24;
export const regularGifts = 23;

export const advent = {
  year: 2026,
  public: false,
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

export const adventKey = (year: number, gift: number) =>
  `advent:${year}:${gift}`;

export function adventStatus(
  player: Pick<Player, 'claimed'>,
  now: number,
  year = advent.year,
) {
  const today = parisDay(now);
  const [y, m, d] = today.split('-').map(Number);
  const december = y === year && m === 12;
  const closed = y > year;
  // Jour atteint : 0 avant décembre, plafonné à 24.
  const reached = closed ? 24 : december ? Math.min(d, 24) : 0;
  const gifts = advent.rewards.map((reward, i) => ({
    gift: i + 1,
    reward,
    opened: player.claimed.includes(adventKey(year, i + 1)),
  }));
  const regular = gifts.slice(0, regularGifts);
  const openedRegular = regular.filter((g) => g.opened).length;
  // Un cadeau par jour écoulé, du 1er au 23.
  const allowance = closed ? 0 : Math.min(reached, regularGifts);
  const available = Math.max(0, allowance - openedRegular);
  const grand = gifts[grandGift - 1];
  return {
    year,
    today,
    day: december ? d : 0,
    closed,
    reached,
    regular,
    openedRegular,
    available,
    grand: {
      ...grand,
      claimable: !closed && !grand.opened && reached >= grandGift,
    },
    openedTotal: gifts.filter((g) => g.opened).length,
  };
}

export function openAdventGift(
  player: Player,
  gift: unknown,
  now: number,
  year = advent.year,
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
  player.claimed.push(adventKey(year, n));
  player.munny += chosen.reward.munny;
  player.tickets += chosen.reward.tickets;
  player.fragments += chosen.reward.fragments;
  return { gift: n, ...chosen.reward };
}

export const adventTotal = advent.rewards.reduce(
  (sum, x) => ({
    munny: sum.munny + x.munny,
    tickets: sum.tickets + x.tickets,
    fragments: sum.fragments + x.fragments,
  }),
  { munny: 0, tickets: 0, fragments: 0 },
);
