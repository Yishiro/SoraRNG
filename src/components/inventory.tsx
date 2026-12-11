'use client';
// Inventaire : tout ce que le joueur possède et peut utiliser (potions,
// élixirs, objets de la boutique), avec les effets en cours.
import { Backpack, Sparkles } from 'lucide-react';
import type { Card, Player } from '../game/core';
import { activeEffects } from '../game/active-effects';
import {
  elixirs,
  isElixir,
  pendingElixirs,
  potionCount,
  potionNames,
  type PotionKind,
} from '../game/potions';
import ItemIcon from './item-icon';
import ShopItems from './shop-items';

const potionKinds = Object.keys(potionNames) as PotionKind[];

export default function Inventory({
  player,
  cards,
  busy,
  now,
  onDrink,
  onUse,
}: {
  player: Player;
  cards: Card[];
  busy: boolean;
  now: number;
  onDrink: (kind: PotionKind) => void;
  onUse: (payload: Record<string, unknown>) => void;
}) {
  const byId = new Map(cards.map((c) => [c.id, c.name]));
  const effects = activeEffects(player, now, (id) => byId.get(id) ?? id);
  const potions = potionKinds.filter((k) => potionCount(player, k) > 0);
  const pending = pendingElixirs(player);
  return (
    <>
      <section className="panel inventory-effects" aria-labelledby="inv-fx">
        <h2 id="inv-fx">
          <Sparkles size={18} aria-hidden="true" /> Effets en cours
        </h2>
        {effects.length ? (
          <ul className="inventory-effect-list">
            {effects.map((e) => (
              <li key={e.id} className={`scope-${e.scope}`}>
                {e.label}
                <small>
                  {e.scope === 'booster'
                    ? 'Toutes les ouvertures'
                    : e.scope === 'standard'
                      ? 'Prochain booster standard'
                      : 'Hors ouverture'}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ranking-note">Aucun effet actif pour l’instant.</p>
        )}
      </section>

      <section className="panel" aria-labelledby="inv-potions">
        <h2 id="inv-potions">
          <Backpack size={18} aria-hidden="true" /> Potions et élixirs
        </h2>
        {potions.length ? (
          <ul className="inventory-potions">
            {potions.map((kind) => (
              <li key={kind}>
                <ItemIcon kind={kind} size={44} />
                <span>
                  <strong>
                    {potionNames[kind]} × {potionCount(player, kind)}
                  </strong>
                  <small>
                    {isElixir(kind)
                      ? `${elixirs[kind].description} Prochain booster seulement.`
                      : 'Boost de chance pendant 30 minutes.'}
                  </small>
                </span>
                <button
                  className="outline"
                  disabled={busy || (isElixir(kind) && pending.includes(kind))}
                  title={
                    isElixir(kind) && pending.includes(kind)
                      ? 'Cet élixir est déjà prêt pour le prochain booster.'
                      : kind === 'rare' || kind === 'holo'
                        ? 'Cumulable ; si ce boost est déjà actif, sa durée est prolongée de 30 min.'
                        : 'Cumulable avec les boosts et l’autre élixir.'
                  }
                  onClick={() => onDrink(kind)}
                >
                  Boire
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ranking-note">
            Aucune potion. Elles se trouvent dans les boosters et au marché
            noir.
          </p>
        )}
      </section>

      <ShopItems
        inventory
        player={player}
        cards={cards}
        busy={busy}
        now={now}
        onBuy={() => {}}
        onUse={onUse}
      />
    </>
  );
}
