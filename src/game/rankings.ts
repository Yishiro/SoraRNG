// Classements calculés à partir de l'état des joueurs : collection hivernale
// (cartes d'hiver distinctes, puis versions holographiques) et top Munny
// (fortune = porte-monnaie + épargne, intérêts compris).
import type { Player } from './core';
import { winterCardIds } from './event-cards';
import { bankMicros } from './finance';

export type RankedPlayer = { id: string; name: string; state: Player };

export type WinterRow = {
  id: string;
  name: string;
  value: number;
  holos: number;
  total: number;
};
export type WealthRow = {
  id: string;
  name: string;
  value: number;
  wallet: number;
  bank: number;
};

const winter = new Set(winterCardIds);

export function rankWinterCollection(
  players: RankedPlayer[],
  limit = 50,
): WinterRow[] {
  return players
    .map(({ id, name, state }) => {
      const owned = state.copies ?? [];
      const found = new Set(
        [...(state.discoveries ?? []), ...owned.map((c) => c.cardId)].filter(
          (c) => winter.has(c),
        ),
      );
      const holos = new Set(
        [
          ...(state.holoDiscoveries ?? []),
          ...owned.filter((c) => c.holo).map((c) => c.cardId),
        ].filter((c) => winter.has(c)),
      );
      return {
        id,
        name,
        value: found.size,
        holos: holos.size,
        total: winter.size,
      };
    })
    .filter((r) => r.value > 0)
    .sort(
      (a, b) =>
        b.value - a.value || b.holos - a.holos || a.id.localeCompare(b.id),
    )
    .slice(0, limit);
}

export function rankWealth(
  players: RankedPlayer[],
  now: number,
  limit = 50,
): WealthRow[] {
  return players
    .map(({ id, name, state }) => {
      let bank = 0;
      try {
        bank = Number(bankMicros(state, now) / 1000000n);
      } catch {
        bank = 0;
      }
      const wallet = Math.max(0, Math.floor(state.munny ?? 0));
      return { id, name, wallet, bank, value: wallet + bank };
    })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
    .slice(0, limit);
}
