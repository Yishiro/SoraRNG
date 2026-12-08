'use client';
import ItemIcon from './item-icon';
import { Clock, Moon } from 'lucide-react';
import type { Card, Player } from '../game/core';
import {
  boughtToday,
  marketOffers,
  nextMarketReset,
  type MarketOffer,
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
  playerId,
  cards,
  now,
  busy,
  onBuy,
}: {
  player?: Player;
  playerId?: string;
  cards: Card[];
  now: number;
  busy: boolean;
  onBuy: (slot: number, day: string) => void;
}) {
  if (!now || !cards.length) return null;
  const day = parisDay(now);
  // Étal propre au joueur ; un visiteur voit un exemple d'étal.
  const offers = marketOffers(day, cards, playerId ?? '');
  const bought = boughtToday(player?.market, day);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const cardOffers = offers.filter(
    (o): o is Extract<MarketOffer, { type: 'card' }> => o.type === 'card',
  );
  const supplies = offers.filter((o) => o.type !== 'card');

  const buyButton = (offer: MarketOffer) => {
    const done = bought.has(offer.slot);
    return (
      <button
        className={done ? 'outline' : 'primary'}
        disabled={!player || busy || done || player.munny < offer.price}
        onClick={() => onBuy(offer.slot, day)}
      >
        {done ? 'Acheté aujourd’hui' : `${fmt(offer.price)} Munny`}
      </button>
    );
  };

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
        Votre étal personnel change chaque jour à minuit. Les cartes
        holographiques n’apparaissent que très rarement. Une seule fois par
        offre et par jour.
      </p>

      <h3 className="black-market-heading">Cartes du jour</h3>
      <ul className="black-market-cards">
        {cardOffers.map((offer) => {
          const card = byId.get(offer.cardId);
          if (!card) return null;
          return (
            <li
              key={offer.slot}
              className={`black-market-card ${offer.holo ? 'holo' : ''} ${bought.has(offer.slot) ? 'bought' : ''}`}
            >
              <GameCard
                card={card}
                holographic={offer.holo}
                showDetails={false}
              />
              <div className="black-market-card-info">
                <strong>{card.name}</strong>
                <small>
                  {card.rarity}
                  {offer.holo ? ' · holographique' : ''}
                </small>
              </div>
              {buyButton(offer)}
            </li>
          );
        })}
      </ul>

      <h3 className="black-market-heading">Fournitures</h3>
      <ul className="black-market-supplies">
        {supplies.map((offer) => (
          <li
            key={offer.slot}
            className={`black-market-supply ${bought.has(offer.slot) ? 'bought' : ''}`}
          >
            <span className="black-market-icon" aria-hidden="true">
              <ItemIcon
                kind={offer.type === 'potion' ? offer.kind : 'fragment'}
                size={40}
              />
            </span>
            <span className="black-market-supply-info">
              <strong>
                {offer.type === 'fragments'
                  ? `${offer.amount} fragments`
                  : offer.type === 'potion'
                    ? potionNames[offer.kind]
                    : ''}
              </strong>
              <small>
                {offer.type === 'fragments'
                  ? 'Pour améliorer vos cartes'
                  : 'À boire quand vous voulez · 30 min'}
              </small>
            </span>
            {buyButton(offer)}
          </li>
        ))}
      </ul>
      {!player && (
        <p className="ranking-note">
          Connectez-vous avec Discord pour découvrir votre étal et y acheter.
        </p>
      )}
    </section>
  );
}
