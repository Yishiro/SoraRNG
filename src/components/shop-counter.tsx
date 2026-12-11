import ItemIcon from './item-icon';
import { Sparkles } from 'lucide-react';
import type { Player } from '../game/core';
import { economy } from '../game/config';

export default function ShopCounter({
  player,
  busy,
  onBuy,
}: {
  player?: Player;
  busy: boolean;
  onBuy: (item: 'ticket' | 'fragments') => void;
}) {
  return (
    <section className="panel">
      <h2>Le comptoir des voyageurs</h2>
      <p>Les achats se font en Munny, la monnaie du jeu.</p>
      <a className="text-link" href="#shop-objects-title">
        Voir les objets de la boutique ↓
      </a>
      <div className="shop-grid">
        <button
          className="purchase"
          disabled={!player || busy || player.munny < economy.summon}
          onClick={() => onBuy('ticket')}
        >
          <Sparkles />
          <strong>Ticket d’invocation</strong>
          <span>Ouvre un booster de cinq cartes.</span>
          <small>{economy.summon.toLocaleString('fr-FR')} Munny</small>
        </button>
        <button
          className="purchase"
          disabled={!player || busy || player.munny < economy.fragmentPackCost}
          onClick={() => onBuy('fragments')}
        >
          <ItemIcon kind="fragment" size={48} />
          <strong>{economy.fragmentPack} fragments</strong>
          <span>Pour monter le niveau de vos exemplaires.</span>
          <small>
            {economy.fragmentPackCost.toLocaleString('fr-FR')} Munny
          </small>
        </button>
      </div>
    </section>
  );
}
