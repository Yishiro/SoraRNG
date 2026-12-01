'use client';
import { useEffect, useRef, useState } from 'react';
import { EyeOff, Gem, Lock, Snowflake, Ticket } from 'lucide-react';
import type { Player } from '../game/core';
import {
  advent,
  adventKey,
  adventStatus,
  adventTotal,
  grandGift,
  type AdventReward,
} from '../game/advent';
import AdventScene from './advent-scene';

// Position des 23 cadeaux dans la pièce (x %, bas y %, taille).
const spots: [number, number, number][] = [
  [5, 76, 0.8],
  [12, 74, 0.95],
  [19.5, 77, 0.75],
  [26, 75, 0.85],
  [8, 87, 1],
  [16.5, 88, 0.9],
  [25, 86, 1.05],
  [12, 98, 1.1],
  [35, 75, 0.8],
  [41.5, 73, 0.7],
  [58.5, 73, 0.7],
  [65, 75, 0.8],
  [33, 88, 0.95],
  [67, 88, 0.95],
  [72.5, 75, 0.8],
  [79, 73, 0.9],
  [86, 75, 0.8],
  [93, 77, 0.75],
  [75.5, 86, 1],
  [84, 85, 1.05],
  [92, 88, 0.95],
  [79.5, 98, 1.1],
  [89.5, 99, 1],
];
const wraps = [
  ['#7a1f2c', '#e9c46a'],
  ['#22306e', '#e9c46a'],
  ['#1f5a3a', '#e9c46a'],
  ['#5b2a6e', '#e9c46a'],
  ['#e9dcc2', '#8a1f2c'],
  ['#1f6a6a', '#f2d48a'],
  ['#b8862b', '#7a1f2c'],
];
const patterns = ['stripes', 'dots', 'harlequin', 'stars', 'plain'];
const shapes = ['cube', 'tall', 'wide'];

function giftLook(n: number) {
  const [color, ribbon] = wraps[(n * 5) % wraps.length];
  return {
    color,
    ribbon,
    pattern: patterns[(n * 7) % patterns.length],
    shape: shapes[(n * 3) % shapes.length],
  };
}

function rewardText(reward: AdventReward) {
  return [
    reward.munny ? `${reward.munny.toLocaleString('fr-FR')} Munny` : '',
    reward.tickets
      ? `${reward.tickets} ticket${reward.tickets > 1 ? 's' : ''}`
      : '',
    reward.fragments ? `${reward.fragments} fragments` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function Gift({
  n,
  opened,
  state,
  grand = false,
}: {
  n: number;
  opened: boolean;
  state: string;
  grand?: boolean;
}) {
  const look = giftLook(n);
  return (
    <span
      className={`gift-art ${grand ? 'stars' : look.pattern} ${grand ? 'grand' : look.shape} ${opened ? 'opened' : ''} ${state}`}
      style={
        {
          '--wrap': grand ? '#22306e' : look.color,
          '--ribbon': grand ? '#e9c46a' : look.ribbon,
          // Chaque paquet bouge à son propre rythme.
          '--d': `${(n * 1.37) % 9}s`,
          '--t': `${7 + (n % 5)}s`,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <span className="gift-glow" />
      <span className="gift-box">
        <span className="gift-lock" />
      </span>
      <span className="gift-lid">
        <span className="gift-bow" />
      </span>
    </span>
  );
}

export default function AdventCalendar({
  player,
  now,
  busy,
  onOpen,
}: {
  player: Player;
  now: number;
  busy: boolean;
  onOpen: (gift: number) => Promise<unknown> | void;
}) {
  const [opening, setOpening] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const claimed = player.claimed;
  const confirmed =
    opening !== null && claimed.includes(adventKey(advent.year, opening));
  // La révélation s'affiche quand le serveur a confirmé l'ouverture ; en cas
  // de refus, le cadeau arrête simplement de trembler.
  useEffect(() => {
    if (opening === null) return;
    if (confirmed) {
      // Synchronise l'animation avec l'état confirmé par le serveur.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRevealed(opening);
      setOpening(null);
      return;
    }
    if (!busy) {
      const timer = setTimeout(() => setOpening(null), 1500);
      return () => clearTimeout(timer);
    }
  }, [confirmed, opening, busy]);
  useEffect(() => {
    if (revealed !== null) closeRef.current?.focus();
  }, [revealed]);

  if (!now) return <p role="status">Chargement des cadeaux…</p>;
  const status = adventStatus(player, now);
  const open = async (n: number) => {
    setOpening(n);
    await onOpen(n);
  };
  const message = status.closed
    ? 'Les cadeaux de Noël sont terminés. Rendez-vous l’an prochain !'
    : status.reached === 0
      ? 'Les cadeaux s’ouvrent à partir du 1er décembre : un cadeau par jour, au choix.'
      : status.available > 0
        ? `${status.available} cadeau${status.available > 1 ? 'x' : ''} à ouvrir : choisissez celui qui vous fait envie.`
        : status.openedRegular >= 23
          ? 'Tous les cadeaux du sapin sont ouverts.'
          : 'Cadeau du jour ouvert : revenez demain pour en choisir un autre.';
  const reward = revealed ? advent.rewards[revealed - 1] : null;
  const grandState =
    opening === grandGift
      ? 'shaking'
      : status.grand.claimable
        ? 'ready'
        : status.grand.opened
          ? ''
          : 'waiting';

  return (
    <>
      {!advent.public && (
        <p className="advent-staff-note" role="note">
          <EyeOff size={14} aria-hidden="true" /> Aperçu réservé à l’équipe :
          les joueurs ne voient pas encore cette page. Les récompenses sont des
          propositions à valider.
        </p>
      )}
      <section className="advent-room" aria-labelledby="advent-title">
        <div className="advent-scene">
          <AdventScene />
          <div className="advent-day-badge">
            <small>Jour</small>
            <strong>{status.day || '—'}</strong>
            <Snowflake size={14} aria-hidden="true" />
          </div>
          <div className="advent-banner">
            <svg
              className="advent-emblem"
              viewBox="0 0 60 40"
              aria-hidden="true"
            >
              <path d="M12 16 L10 6 L20 11 L30 2 L40 11 L50 6 L48 16 Z" />
              <path d="M30 38 C14 28 16 16 25 17 C27 17 29 19 30 21 C31 19 33 17 35 17 C44 16 46 28 30 38 Z" />
            </svg>
            <h2 id="advent-title">Cadeaux de Noël</h2>
            <small>✦ 1er – 24 décembre ✦</small>
          </div>
          <div className="advent-counter">
            ✦ {status.openedTotal}/24 ouverts ✦
          </div>
        </div>

        <ul className="advent-gifts" aria-label="Cadeaux au pied du sapin">
          {status.regular.map((g, i) => {
            const [x, y, s] = spots[i];
            const can = !g.opened && status.available > 0 && !busy;
            const state =
              opening === g.gift
                ? 'shaking'
                : can
                  ? 'ready'
                  : g.opened
                    ? ''
                    : 'waiting';
            return (
              <li
                key={g.gift}
                className="advent-gift"
                style={
                  {
                    '--x': `${x}%`,
                    '--y': `${y}%`,
                    '--s': s,
                  } as React.CSSProperties
                }
              >
                <button
                  disabled={!can}
                  onClick={() => open(g.gift)}
                  aria-label={
                    g.opened
                      ? `Cadeau ${g.gift} ouvert : ${rewardText(g.reward)}`
                      : `Ouvrir le cadeau ${g.gift}`
                  }
                  title={g.opened ? rewardText(g.reward) : undefined}
                >
                  <Gift n={g.gift} opened={g.opened} state={state} />
                </button>
              </li>
            );
          })}
          <li className="advent-gift grand-spot">
            <button
              disabled={!status.grand.claimable || busy}
              onClick={() => open(grandGift)}
              aria-label={
                status.grand.opened
                  ? `Grand cadeau ouvert : ${rewardText(status.grand.reward)}`
                  : status.grand.claimable
                    ? 'Ouvrir le grand cadeau du 24 décembre'
                    : 'Grand cadeau, s’ouvre le 24 décembre'
              }
            >
              <Gift
                n={grandGift}
                grand
                opened={status.grand.opened}
                state={grandState}
              />
              <span className="grand-label">
                {status.grand.opened ? (
                  rewardText(status.grand.reward)
                ) : status.grand.claimable ? (
                  'Le grand cadeau !'
                ) : (
                  <>
                    <Lock size={12} aria-hidden="true" /> 24 décembre
                  </>
                )}
              </span>
            </button>
          </li>
        </ul>
        <div className="advent-plaque">
          <p className="advent-message" role="status">
            {message}
          </p>
          <p className="advent-total">
            À gagner au total : {rewardText(adventTotal)}
          </p>
        </div>
      </section>

      {revealed !== null && reward && (
        <div
          className="advent-reveal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="advent-reveal-title"
          onKeyDown={(e) => e.key === 'Escape' && setRevealed(null)}
        >
          <div className="advent-reveal-card">
            <div className="advent-burst" aria-hidden="true" />
            <Gift
              n={revealed}
              grand={revealed === grandGift}
              opened
              state="revealing"
            />
            <h3 id="advent-reveal-title">
              {revealed === grandGift ? 'Joyeux Noël !' : 'Surprise !'}
            </h3>
            <ul>
              {reward.munny > 0 && (
                <li>
                  <strong>{reward.munny.toLocaleString('fr-FR')}</strong> Munny
                </li>
              )}
              {reward.tickets > 0 && (
                <li>
                  <Ticket size={16} aria-hidden="true" />
                  <strong>{reward.tickets}</strong> ticket
                  {reward.tickets > 1 ? 's' : ''}
                </li>
              )}
              {reward.fragments > 0 && (
                <li>
                  <Gem size={16} aria-hidden="true" />
                  <strong>{reward.fragments}</strong> fragments
                </li>
              )}
            </ul>
            <button
              ref={closeRef}
              className="primary"
              onClick={() => setRevealed(null)}
            >
              Merci !
            </button>
          </div>
        </div>
      )}
    </>
  );
}
