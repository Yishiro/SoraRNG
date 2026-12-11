import ItemIcon from './item-icon';
import Link from 'next/link';
import type { Player } from '../game/core';
import { boosts, summonOdds, type BoostKind } from '../game/boosts';
import {
  elixirs,
  elixirKinds,
  potionCount,
  type PotionKind,
} from '../game/potions';

export default function BoostShop({
  player,
  busy,
  now,
  onBuy,
  onDrink,
}: {
  player?: Player;
  busy: boolean;
  now: number;
  onBuy: (kind: BoostKind) => void;
  onDrink: (kind: PotionKind) => void;
}) {
  const { active } = summonOdds(player?.boost, now);
  return (
    <section className="panel">
      <h2>Boosts temporaires</h2>
      <p>
        Chaque boost s’active à l’achat pour 30 minutes et s’applique à vos
        ouvertures pendant cette période. Un seul boost peut être actif à la
        fois. Les potions trouvées dans les boosters ou achetées au marché noir
        donnent le même effet : buvez-les quand vous voulez.
      </p>
      {active && (
        <p role="status">
          {boosts[active.kind].name} actif encore{' '}
          {Math.ceil((active.expiresAt - now) / 60000)} min.
        </p>
      )}
      <div className="shop-grid">
        {(['rare', 'holo'] as const).map((kind) => {
          const boost = boosts[kind];
          return (
            <div
              className={`purchase boost-tile${active?.kind === kind ? ' active' : ''}`}
              key={kind}
            >
              <ItemIcon kind={kind} size={48} />
              <strong>{boost.name}</strong>
              <span>{boost.description}</span>
              <button
                className="outline"
                disabled={
                  !player ||
                  busy ||
                  Boolean(active || player.elixir) ||
                  player.munny < boost.cost
                }
                onClick={() => onBuy(kind)}
              >
                Activer pour {boost.cost.toLocaleString('fr-FR')} Munny
              </button>
              {player && (
                <button
                  className="text-link potion-drink"
                  disabled={
                    busy ||
                    Boolean(active || player.elixir) ||
                    potionCount(player, kind) < 1
                  }
                  onClick={() => onDrink(kind)}
                >
                  Boire une potion ({potionCount(player, kind)} en stock)
                </button>
              )}
            </div>
          );
        })}
      </div>
      <h3>Élixirs de chance</h3>
      <p>
        En vente occasionnellement au marché noir. L’effet s’applique aux cinq
        cartes du prochain booster, y compris si vous ouvrez un coffret de dix.
      </p>
      {player?.elixir && (
        <p role="status">
          {elixirs[player.elixir].name} prêt pour votre prochain booster.
        </p>
      )}
      <div className="shop-grid">
        {elixirKinds.map((kind) => (
          <div
            className={`purchase boost-tile${player?.elixir === kind ? ' active' : ''}`}
            key={kind}
          >
            <ItemIcon kind={kind} size={72} />
            <strong>{elixirs[kind].name}</strong>
            <span>{elixirs[kind].description}</span>
            {player && (
              <button
                className="outline"
                type="button"
                aria-label={`Boire : ${elixirs[kind].name}`}
                disabled={
                  busy ||
                  Boolean(active || player.elixir) ||
                  potionCount(player, kind) < 1
                }
                onClick={() => onDrink(kind)}
              >
                Boire ({potionCount(player, kind)} en stock)
              </button>
            )}
          </div>
        ))}
      </div>
      <Link href="/summon" className="text-link">
        Voir les probabilités d’ouverture
      </Link>
    </section>
  );
}
