// Effets actifs d'un joueur, en un seul endroit : la page Boosters, l'écran
// d'ouverture, la Boutique et l'Inventaire affichent la même liste.
// - booster : s'applique à toute ouverture (boost de chance, élixir) ;
// - standard : s'applique au prochain booster standard (objets de boutique) ;
// - other : effets hors ouverture (atelier, marché, missions, profil).
import { activeBoosts, boosts } from './boosts';
import type { Player } from './core';
import { elixirChargeCount, elixirs, pendingElixirs } from './potions';
import { shopThemes } from './shop-items';

export type ActiveEffect = {
  id: string;
  label: string;
  scope: 'booster' | 'standard' | 'other';
};

export function activeEffects(
  player: Player | undefined,
  now: number,
  model: (cardId: string) => string = (id) => id,
): ActiveEffect[] {
  if (!player) return [];
  const items = player.items;
  const effects: (ActiveEffect | false | undefined | '')[] = [];
  for (const boost of activeBoosts(player, now))
    effects.push({
      id: `boost-${boost.kind}`,
      label: `${boosts[boost.kind].name} · ${Math.max(1, Math.ceil((boost.expiresAt - now) / 60000))} min restantes`,
      scope: 'booster',
    });
  for (const elixir of pendingElixirs(player)) {
    const count = elixirChargeCount(player, elixir);
    effects.push({
      id: `elixir-${elixir}`,
      label: `${elixirs[elixir].name} · ${count} booster${count > 1 ? 's' : ''} en réserve`,
      scope: 'booster',
    });
  }
  if (items) {
    effects.push(
      items.world && {
        id: 'charme-provenance',
        label: `Charme de provenance · ${items.world}`,
        scope: 'standard',
      },
      items.compass && {
        id: 'boussole-codex',
        label: 'Boussole du Codex',
        scope: 'standard',
      },
      items.unique && {
        id: 'scelle-anti-doublon',
        label: 'Scellé anti-doublon',
        scope: 'standard',
      },
      items.mirror && {
        id: 'miroir-codex',
        label: `Miroir du Codex · ${model(items.mirror)}`,
        scope: 'standard',
      },
      items.research && {
        id: 'contrat-recherche',
        label: `Contrat de recherche · ${model(items.research.cardId)} · ${items.research.remaining} booster${items.research.remaining > 1 ? 's' : ''} restant${items.research.remaining > 1 ? 's' : ''}`,
        scope: 'standard',
      },
      items.catalyst && {
        id: 'catalyseur',
        label: 'Catalyseur actif',
        scope: 'other',
      },
      Boolean(items.recycle) && {
        id: 'pochette-recyclage',
        label: `Recyclage · ${items.recycle} doublon${items.recycle! > 1 ? 's' : ''} restant${items.recycle! > 1 ? 's' : ''}`,
        scope: 'other',
      },
      items.discount && {
        id: 'bon-remise',
        label: 'Remise active',
        scope: 'other',
      },
      Boolean(items.extension && now && items.extension.until > now) && {
        id: 'bon-rattrapage',
        label: `Mission quotidienne prolongée · jusqu’au ${new Date(items.extension!.until).toLocaleDateString('fr-FR')}`,
        scope: 'other',
      },
      items.gift && {
        id: 'sceau-don',
        label: 'Sceau prêt pour le prochain don',
        scope: 'other',
      },
      items.back && {
        id: 'dos-booster',
        label: `Dos de booster · ${shopThemes[items.back]}`,
        scope: 'other',
      },
    );
  }
  return effects.filter((e): e is ActiveEffect => Boolean(e));
}

// Effets qui agissent sur une ouverture : tous les boosters pour les boosts et
// élixirs, seulement les boosters standard pour les objets de boutique.
export function openingEffects(
  player: Player | undefined,
  now: number,
  themed: boolean,
  model?: (cardId: string) => string,
) {
  return activeEffects(player, now, model).filter(
    (e) => e.scope === 'booster' || (e.scope === 'standard' && !themed),
  );
}
