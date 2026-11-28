'use client';
import { useState } from 'react';
import { Gift, Lock, Check, Ticket, Gem, EyeOff } from 'lucide-react';
import type { Player } from '../game/core';
import {
  advent,
  adventStatus,
  adventTotal,
  type AdventReward,
} from '../game/advent';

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

export default function AdventCalendar({
  player,
  now,
  busy,
  onOpen,
}: {
  player: Player;
  now: number;
  busy: boolean;
  onOpen: (day: number) => Promise<unknown> | void;
}) {
  const [last, setLast] = useState<number | null>(null);
  if (!now) return <p role="status">Chargement du calendrier…</p>;
  const status = adventStatus(player, now);
  const opened = status.days.filter((d) => d.opened).length;
  const waiting = status.days.filter((d) => d.claimable).length;
  return (
    <>
      {!advent.public && (
        <p className="advent-staff-note" role="note">
          <EyeOff size={14} aria-hidden="true" /> Aperçu réservé à l’équipe :
          les joueurs ne voient pas encore cette page. Les récompenses sont des
          propositions à valider.
        </p>
      )}
      <section className="panel advent-hero" aria-labelledby="advent-title">
        <span className="eyebrow">Décembre {status.year}</span>
        <h2 id="advent-title">
          <Gift size={20} aria-hidden="true" /> Une surprise par jour jusqu’à
          Noël
        </h2>
        <p>
          {status.closed
            ? 'Le calendrier est terminé. Rendez-vous l’an prochain.'
            : status.reached === 0
              ? 'La première case s’ouvre le 1er décembre. Une nouvelle case chaque jour jusqu’au 24.'
              : `${opened}/24 cases ouvertes${waiting ? ` · ${waiting} à ouvrir` : ''}. Une case manquée reste disponible jusqu’au 31 décembre.`}
        </p>
        <small>Au total : {rewardText(adventTotal)}</small>
      </section>
      <section className="panel" aria-label="Cases du calendrier">
        <ol className="advent-grid">
          {status.days.map((d) => {
            const state = d.opened
              ? 'opened'
              : d.claimable
                ? 'ready'
                : 'locked';
            return (
              <li
                key={d.day}
                className={`advent-door ${state} ${d.today ? 'today' : ''} ${d.day === 24 ? 'grand' : ''} ${last === d.day ? 'just' : ''}`}
              >
                <button
                  disabled={busy || !d.claimable}
                  aria-label={
                    d.opened
                      ? `Case ${d.day} ouverte : ${rewardText(d.reward)}`
                      : d.claimable
                        ? `Ouvrir la case ${d.day}`
                        : `Case ${d.day}, disponible le ${d.day} décembre`
                  }
                  onClick={async () => {
                    await onOpen(d.day);
                    setLast(d.day);
                  }}
                >
                  <span className="advent-number">{d.day}</span>
                  {d.opened ? (
                    <span className="advent-reward">
                      <Check size={14} aria-hidden="true" />
                      {d.reward.munny > 0 && (
                        <strong>
                          {d.reward.munny.toLocaleString('fr-FR')}
                        </strong>
                      )}
                      {d.reward.tickets > 0 && (
                        <small>
                          <Ticket size={12} aria-hidden="true" /> ×
                          {d.reward.tickets}
                        </small>
                      )}
                      {d.reward.fragments > 0 && (
                        <small>
                          <Gem size={12} aria-hidden="true" /> ×
                          {d.reward.fragments}
                        </small>
                      )}
                    </span>
                  ) : d.claimable ? (
                    <span className="advent-reward">
                      <Gift size={18} aria-hidden="true" />
                      <small>Ouvrir</small>
                    </span>
                  ) : (
                    <span className="advent-reward">
                      <Lock size={14} aria-hidden="true" />
                      <small>{d.day} déc.</small>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
