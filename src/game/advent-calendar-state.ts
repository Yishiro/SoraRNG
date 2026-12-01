import type { Player } from './core';
import { parisDay } from './streak';

export const adventYear = 2026;
export const grandGift = 24;
export const regularGifts = 23;

export const adventKey = (year: number, gift: number) =>
  `advent:${year}:${gift}`;

export function adventStatus(
  player: Pick<Player, 'claimed'>,
  now: number,
  year = adventYear,
) {
  const today = parisDay(now);
  const [y, m, d] = today.split('-').map(Number);
  const december = y === year && m === 12;
  const closed = y > year;
  // Jour atteint : 0 avant décembre, plafonné à 24.
  const reached = closed ? 24 : december ? Math.min(d, 24) : 0;
  const gifts = Array.from({ length: grandGift }, (_, i) => ({
    gift: i + 1,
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
