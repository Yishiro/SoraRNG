// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { initialPlayer } from '../../src/game/core';
import {
  advent,
  adventStatus,
  adventTotal,
  openAdventDay,
} from '../../src/game/advent';

const at = (iso: string) => Date.parse(iso);

describe('calendrier de l’Avent', () => {
  it('reste réservé à l’équipe et compte 24 cases', () => {
    expect(advent.public).toBe(false);
    expect(advent.rewards).toHaveLength(24);
    expect(adventTotal.munny).toBeGreaterThan(0);
  });

  it('n’ouvre rien avant le 1er décembre, heure de Paris', () => {
    const p = initialPlayer();
    // 30 novembre 23 h 30 à Paris : encore novembre.
    const before = at('2026-11-30T22:30:00Z');
    expect(adventStatus(p, before).reached).toBe(0);
    expect(() => openAdventDay(p, 1, before)).toThrow(/pas encore/);
    // 1er décembre 0 h 30 à Paris.
    const result = openAdventDay(p, 1, at('2026-11-30T23:30:00Z'));
    expect(result).toMatchObject({ day: 1, ...advent.rewards[0] });
  });

  it('crédite chaque case une seule fois et refuse les cases futures', () => {
    const p = initialPlayer();
    const start = {
      munny: p.munny,
      tickets: p.tickets,
      fragments: p.fragments,
    };
    const day6 = at('2026-12-06T10:00:00+01:00');
    expect(() => openAdventDay(p, 7, day6)).toThrow(/pas encore/);
    openAdventDay(p, 6, day6);
    expect(p.tickets).toBe(start.tickets + advent.rewards[5].tickets);
    expect(() => openAdventDay(p, 6, day6)).toThrow(/déjà ouverte/);
    // Les cases manquées restent ouvrables.
    openAdventDay(p, 2, day6);
    expect(p.fragments).toBe(start.fragments + advent.rewards[1].fragments);
    expect(adventStatus(p, day6).days.filter((d) => d.claimable)).toHaveLength(
      4,
    );
    expect(() => openAdventDay(p, 0, day6)).toThrow(/invalide/);
    expect(() => openAdventDay(p, '3', day6)).toThrow(/invalide/);
  });

  it('garde les cases jusqu’au 31 décembre puis ferme', () => {
    const p = initialPlayer();
    expect(
      adventStatus(p, at('2026-12-31T20:00:00+01:00')).days[23].claimable,
    ).toBe(true);
    const closed = adventStatus(p, at('2027-01-01T10:00:00+01:00'));
    expect(closed.closed).toBe(true);
    expect(closed.days.some((d) => d.claimable)).toBe(false);
  });
});
