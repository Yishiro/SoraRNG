// Calendrier de l'Avent : une case par jour du 1er au 24 décembre (jours de
// Paris). Une case s'ouvre à partir de son jour ; une case manquée reste
// ouvrable jusqu'au 31 décembre. Chaque case ne s'ouvre qu'une fois.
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

export const advent = {
  year: 2026,
  public: false,
  rewards: [
    r(500),
    r(500, 0, 5),
    r(750),
    r(750, 0, 5),
    r(1000),
    r(0, 1),
    r(1000),
    r(1000, 0, 10),
    r(1250),
    r(1250, 0, 10),
    r(1500),
    r(0, 2),
    r(1500),
    r(1500, 0, 15),
    r(1750),
    r(1750, 0, 15),
    r(2000),
    r(0, 2),
    r(2000),
    r(2000, 0, 20),
    r(2500),
    r(2500, 0, 20),
    r(3000),
    r(5000, 3, 25),
  ] as AdventReward[],
};

export const adventKey = (year: number, day: number) => `advent:${year}:${day}`;

export function adventStatus(
  player: Pick<Player, 'claimed'>,
  now: number,
  year = advent.year,
) {
  const today = parisDay(now);
  const [y, m, d] = today.split('-').map(Number);
  const december = y === year && m === 12;
  // Jour du calendrier atteint : 0 avant décembre, 24 à partir du 24.
  const reached = december ? Math.min(d, 24) : y > year ? 24 : 0;
  const closed = y > year;
  const days = advent.rewards.map((reward, i) => {
    const day = i + 1;
    const opened = player.claimed.includes(adventKey(year, day));
    return {
      day,
      reward,
      opened,
      available: !closed && day <= reached,
      claimable: !closed && !opened && day <= reached,
      today: december && day === d,
    };
  });
  return { year, today, closed, reached, days };
}

export function openAdventDay(
  player: Player,
  day: unknown,
  now: number,
  year = advent.year,
) {
  if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > 24)
    throw new Error('Case du calendrier invalide.');
  const status = adventStatus(player, now, year).days[(day as number) - 1];
  if (status.opened) throw new Error('Cette case est déjà ouverte.');
  if (!status.claimable)
    throw new Error('Cette case n’est pas encore disponible.');
  player.claimed.push(adventKey(year, status.day));
  player.munny += status.reward.munny;
  player.tickets += status.reward.tickets;
  player.fragments += status.reward.fragments;
  return { day: status.day, ...status.reward };
}

export const adventTotal = advent.rewards.reduce(
  (sum, x) => ({
    munny: sum.munny + x.munny,
    tickets: sum.tickets + x.tickets,
    fragments: sum.fragments + x.fragments,
  }),
  { munny: 0, tickets: 0, fragments: 0 },
);
