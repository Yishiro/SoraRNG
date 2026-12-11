// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { initialPlayer, type Player } from '../../src/game/core';
import { activeEffects, openingEffects } from '../../src/game/active-effects';

const now = Date.parse('2026-12-12T10:00:00+01:00');
const player = (change: Partial<Player>): Player => ({
  ...initialPlayer(),
  ...change,
});

describe('effets actifs', () => {
  it('liste boost, élixir et objets avec leur portée', () => {
    const p = player({
      boost: { kind: 'rare', expiresAt: now + 10 * 60000 },
      elixir: 'prisme',
      items: {
        inventory: {},
        compass: true,
        unique: true,
        mirror: 'KH-001',
        research: { cardId: 'KH-002', remaining: 3 },
        catalyst: true,
        recycle: 4,
      },
    });
    const effects = activeEffects(p, now, (id) => `Carte ${id}`);
    expect(effects.map((e) => [e.id, e.scope])).toEqual([
      ['boost-rare', 'booster'],
      ['elixir-prisme', 'booster'],
      ['boussole-codex', 'standard'],
      ['scelle-anti-doublon', 'standard'],
      ['miroir-codex', 'standard'],
      ['contrat-recherche', 'standard'],
      ['catalyseur', 'other'],
      ['pochette-recyclage', 'other'],
    ]);
    expect(effects[0].label).toContain('10 min');
    expect(effects[4].label).toContain('Carte KH-001');
    expect(effects[5].label).toContain('3 boosters restants');
  });

  it('un boost expiré ou un compteur à zéro ne s’affiche pas', () => {
    const p = player({
      boost: { kind: 'holo', expiresAt: now - 1 },
      items: { inventory: {}, recycle: 0 },
    });
    expect(activeEffects(p, now)).toEqual([]);
    expect(activeEffects(undefined, now)).toEqual([]);
  });

  it('ouverture : objets de boutique seulement pour les boosters standard', () => {
    const p = player({
      elixir: 'roi-des-cartes',
      items: { inventory: {}, compass: true, catalyst: true },
    });
    expect(openingEffects(p, now, false).map((e) => e.id)).toEqual([
      'elixir-roi-des-cartes',
      'boussole-codex',
    ]);
    expect(openingEffects(p, now, true).map((e) => e.id)).toEqual([
      'elixir-roi-des-cartes',
    ]);
  });
});
