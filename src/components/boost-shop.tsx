import ItemIcon from './item-icon';
import Link from 'next/link';
import type { Player } from '../game/core';
import { activeBoosts, boosts, type BoostKind } from '../game/boosts';
import {
  elixirs,
  elixirKinds,
  pendingElixirs,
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
  const actives = activeBoosts(player, now);
  const pending = pendingElixirs(player);
  const isActive = (kind: BoostKind) => actives.some((b) => b.kind === kind);
  return (
    <section className="panel">
      <h2>Boosts temporaires</h2>
      <p>
        Chaque boost s’active à l’achat pour 30 minutes et s’applique à vos
        ouvertures pendant cette période. Les deux boosts se cumulent, et
        racheter un boost déjà actif prolonge sa durée de 30 minutes. Les
        potions trouvées dans les boosters ou achetées au marché noir donnent le
        même effet : buvez-les quand vous voulez.
      </p>
      {actives.map((active) => (
        <p role="status" key={active.kind}>
          {boosts[active.kind].name} actif encore{' '}
          {Math.ceil((active.expiresAt - now) / 60000)} min.
        </p>
      ))}
      <div className="shop-grid">
        {(['rare', 'holo'] as const).map((kind) => {
          const boost = boosts[kind];
          return (
            <div
              className={`purchase boost-tile${isActive(kind) ? ' active' : ''}`}
              key={kind}
            >
              <ItemIcon kind={kind} size={48} />
              <strong>{boost.name}</strong>
              <span>{boost.description}</span>
              <button
                className="outline"
                disabled={!player || busy || player.munny < boost.cost}
                onClick={() => onBuy(kind)}
              >
                {isActive(kind) ? 'Prolonger' : 'Activer'} pour{' '}
                {boost.cost.toLocaleString('fr-FR')} Munny
              </button>
              {player && (
                <button
                  className="text-link potion-drink"
                  disabled={busy || potionCount(player, kind) < 1}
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
        Les deux élixirs se cumulent entre eux et avec les boosts : le bonus de
        la potion holographique s’ajoute aux 5 % du Prisme.
      </p>
      {pending.map((kind) => (
        <p role="status" key={kind}>
          {elixirs[kind].name} prêt pour votre prochain booster.
        </p>
      ))}
      <div className="shop-grid">
        {elixirKinds.map((kind) => (
          <div
            className={`purchase boost-tile${pending.includes(kind) ? ' active' : ''}`}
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
                  pending.includes(kind) ||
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
