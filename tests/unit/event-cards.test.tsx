// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { caps, draw, initialPlayer, rarities } from '../../src/game/core';
import { liveCatalog, parseSourceCatalog } from '../../src/game/catalog';
import {
  eventCatalog,
  isStandardCardId,
  standardCards,
  winterCardIds,
  winterCards,
} from '../../src/game/event-cards';
import { themedBoosters } from '../../src/game/themed-boosters';
import {
  codexRewardStatus,
  discoveredCount,
} from '../../src/game/codex-rewards';

const base = liveCatalog(
  parseSourceCatalog(
    JSON.parse(readFileSync('data/kingdom_hearts_catalogue_150.json', 'utf8')),
  ).cards,
);
const winter = themedBoosters.find((b) => b.id === 'hiver-2026')!;
const all = [...base, ...eventCatalog(winter.rates, winter.holoRate)];

describe('cartes d’hiver (catalogue d’événement)', () => {
  it('39 cartes KH-151 à KH-189, toutes les raretés, niveaux maximum du jeu', () => {
    expect(winterCards).toHaveLength(39);
    expect(winterCardIds[0]).toBe('KH-151');
    expect(winterCardIds.at(-1)).toBe('KH-189');
    expect(new Set([...base.map((c) => c.id), ...winterCardIds]).size).toBe(
      189,
    );
    const events = eventCatalog(winter.rates, winter.holoRate);
    rarities.forEach((r, i) => {
      const pool = events.filter((c) => c.rarity === r);
      expect(pool.length).toBeGreaterThan(0);
      expect(pool.every((c) => c.maxLevel === caps[i])).toBe(true);
    });
    expect(events.filter((c) => c.rarity === 'Secret')).toHaveLength(2);
  });

  it('le booster hivernal ne tire que les cartes d’hiver', () => {
    expect(winter.cardIds).toEqual(winterCardIds);
    const pool = all.filter((c) => winter.cardIds!.includes(c.id));
    for (let i = 0; i < 500; i++)
      expect(winterCardIds).toContain(
        draw(pool, undefined, {
          rates: winter.rates,
          holoRate: winter.holoRate,
        }).cardId,
      );
  });

  it('le booster standard et ses taux ne changent pas', () => {
    expect(standardCards(all)).toHaveLength(150);
    expect(standardCards(all).map((c) => c.taux_modele_pct)).toEqual(
      base.map((c) => c.taux_modele_pct),
    );
    for (let i = 0; i < 500; i++)
      expect(isStandardCardId(draw(standardCards(all)).cardId)).toBe(true);
  });

  it('le Codex et ses paliers ne comptent pas les cartes d’hiver', () => {
    const p = {
      ...initialPlayer(),
      discoveries: [...base.slice(0, 20).map((c) => c.id), ...winterCardIds],
    };
    expect(discoveredCount(p)).toBe(20);
    expect(codexRewardStatus(p).some((m) => m.claimable)).toBe(false);
  });
});
