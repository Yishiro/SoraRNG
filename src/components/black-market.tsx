'use client';
import { Clock, Gem, Moon } from 'lucide-react';
import type { Card, Player } from '../game/core';
import {
  boughtToday,
  marketOffers,
  nextMarketReset,
} from '../game/black-market';
import { potionNames } from '../game/potions';
import { parisDay } from '../game/streak';
import GameCard from './game-card';

const fmt = (n: number) => n.toLocaleString('fr-FR');

function countdown(ms: number) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

export default function BlackMarket({
  player,
  cards,
  now,
  busy,
  onBuy,
}: {
  player?: Player;
  cards: Card[];
  now: number;
  busy: boolean;
  onBuy: (slot: number, day: string) => void;
}) {
  if (!now || !cards.length) return null;
  const day = parisDay(now);
  const offers = marketOffers(day, cards);
  const bought = boughtToday(player?.market, day);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return (
    <section
      className="panel black-market"
      aria-labelledby="black-market-title"
    >
      <div className="section-title">
        <h2 id="black-market-title">
          <Moon size={18} aria-hidden="true" /> Marché noir
        </h2>
        <small>
          <Clock size={13} aria-hidden="true" /> Nouvel étal dans{' '}
          {countdown(nextMarketReset(now) - now)}
        </small>
      </div>
      <p>
        Chaque jour à minuit, de nouvelles marchandises. Les cartes
        holographiques n’apparaissent que très rarement. Une seule fois par
        offre et par jour.
      </p>
      <ul className="black-market-grid">
        {offers.map((offer) => {
          const done = bought.has(offer.slot);
          const card = offer.type === 'card' ? byId.get(offer.cardId) : null;
          return (
            <li
              key={offer.slot}
              className={`black-market-offer ${offer.type} ${offer.type === 'card' && offer.holo ? 'holo' : ''} ${done ? 'bought' : ''}`}
            >
              {offer.type === 'card' && card ? (
                <>
                  <GameCard
                    card={card}
                    holographic={offer.holo}
                    showDetails={false}
                  />
                  <strong>
                    {card.name}
                    {offer.holo ? ' · holographique' : ''}
                  </strong>
                  <small>
                    {card.rarity} · {card.version}
                  </small>
                </>
              ) : offer.type === 'fragments' ? (
                <>
                  <span className="black-market-icon" aria-hidden="true">
                    <Gem />
                  </span>
                  <strong>{offer.amount} fragments</strong>
                  <small>Pour améliorer vos cartes</small>
                </>
              ) : offer.type === 'potion' ? (
                <>
                  <span className="black-market-icon" aria-hidden="true">
                    🧪
                  </span>
                  <strong>{potionNames[offer.kind]}</strong>
                  <small>À boire quand vous voulez · 30 min</small>
                </>
              ) : null}
              <button
                className={done ? 'outline' : 'primary'}
                disabled={!player || busy || done || player.munny < offer.price}
                onClick={() => onBuy(offer.slot, day)}
              >
                {done
                  ? 'Acheté aujourd’hui'
                  : `Acheter · ${fmt(offer.price)} Munny`}
              </button>
            </li>
          );
        })}
      </ul>
      {!player && (
        <p className="ranking-note">
          Connectez-vous avec Discord pour acheter au marché noir.
        </p>
      )}
    </section>
  );
}
