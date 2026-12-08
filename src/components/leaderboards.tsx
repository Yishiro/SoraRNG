'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';

type Row = { id: string; name: string; value: number };
type Board = {
  season: {
    id: string;
    label: string;
    endsAt: string;
    rewards: number[];
    standings: { id: string; name: string; points: number }[];
  };
  previous: {
    id: string;
    label: string;
    winners: { id: string; name: string; rank: number; reward: number }[];
  } | null;
  collection: Row[];
  holos: Row[];
  codex: Row[];
  winterCollection?: {
    id: string;
    name: string;
    value: number;
    holos: number;
    total: number;
  }[];
  wealth?: {
    id: string;
    name: string;
    value: number;
    wallet: number;
    bank: number;
  }[];
  drops?: {
    start: string;
    end: string;
    standard: { id: string; name: string; points: number; cards: number }[];
    winter: { id: string; name: string; points: number; cards: number }[];
  };
};
type Tab =
  | 'season'
  | 'drops'
  | 'winter'
  | 'winterCollection'
  | 'wealth'
  | 'collection'
  | 'holos'
  | 'codex';
const tabs: [Tab, string, string][] = [
  ['season', 'Saison', 'points'],
  ['drops', 'Drops boosters', 'points'],
  ['winter', 'Drops hivernal', 'points'],
  ['winterCollection', 'Collection hivernale', 'cartes'],
  ['wealth', 'Top Munny', 'Munny'],
  ['collection', 'Collection', 'exemplaires'],
  ['holos', 'Holographiques', 'holos'],
  ['codex', 'Codex', 'modèles'],
];

function daysLeft(iso: string) {
  const days = Math.ceil((Date.parse(iso) - Date.now()) / 86400000);
  return days <= 1 ? 'dernier jour' : `${days} jours restants`;
}

export default function Leaderboards({ playerId }: { playerId?: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('season');
  useEffect(() => {
    let active = true;
    fetch('/api/leaderboards')
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok || !body?.season)
          throw new Error(body?.error ?? 'Classement indisponible');
        if (active) setBoard(body);
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!board) return <p role="status">Chargement du classement…</p>;
  const rows: (Row & { reward?: number; detail?: string })[] =
    tab === 'season'
      ? board.season.standings.map((s, i) => ({
          id: s.id,
          name: s.name,
          value: s.points,
          reward: board.season.rewards[i],
        }))
      : tab === 'winterCollection'
        ? (board.winterCollection ?? []).map((r) => ({
            id: r.id,
            name: r.name,
            value: r.value,
            detail: `${r.value}/${r.total}${r.holos ? ` · ${r.holos} holo${r.holos > 1 ? 's' : ''}` : ''}`,
          }))
        : tab === 'wealth'
          ? (board.wealth ?? []).map((r) => ({
              id: r.id,
              name: r.name,
              value: r.value,
              detail: r.bank
                ? `${r.wallet.toLocaleString('fr-FR')} en poche · ${r.bank.toLocaleString('fr-FR')} épargnés`
                : '',
            }))
          : tab === 'drops' || tab === 'winter'
            ? (
                board.drops?.[tab === 'drops' ? 'standard' : 'winter'] ?? []
              ).map((d) => ({ id: d.id, name: d.name, value: d.points }))
            : board[tab];
  const dropTab = tab === 'drops' || tab === 'winter';
  const dropEnd = board.drops
    ? new Date(Date.parse(board.drops.end) - 1).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        timeZone: 'Europe/Paris',
      })
    : '';
  const unit = tabs.find(([t]) => t === tab)![2];
  return (
    <>
      <section className="panel season-hero" aria-labelledby="season-title">
        <span className="eyebrow">Saison de {board.season.label}</span>
        <h2 id="season-title">
          <Trophy size={20} aria-hidden="true" /> Le podium du mois
        </h2>
        <p>
          Gagnez des points en ouvrant des boosters (plus la carte est rare,
          plus elle rapporte), en obtenant des holographiques, en terminant des
          quêtes, en fusionnant et en éveillant vos cartes. Le classement repart
          à zéro chaque mois, {daysLeft(board.season.endsAt)}.
        </p>
        <ol className="season-rewards">
          {board.season.rewards.map((reward, i) => (
            <li key={i}>
              <span>{i + 1}</span>
              <strong>{reward.toLocaleString('fr-FR')} Munny</strong>
            </li>
          ))}
        </ol>
        {board.previous && (
          <p className="season-previous">
            Saison de {board.previous.label} :{' '}
            {board.previous.winners
              .map((w) => `${w.rank}. ${w.name}`)
              .join(' · ')}
          </p>
        )}
      </section>
      <section className="panel" aria-label="Classements">
        <div
          className="quest-tabs"
          role="tablist"
          aria-label="Type de classement"
        >
          {tabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'active' : ''}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'winterCollection' && (
          <p className="ranking-note">
            Cartes d’hiver différentes découvertes (sur{' '}
            {board.winterCollection?.[0]?.total ?? 39}), puis nombre de versions
            holographiques en cas d’égalité. Les cartes s’obtiennent dans le
            Booster hivernal, jusqu’au {dropEnd || '6 janvier'}.
          </p>
        )}
        {tab === 'wealth' && (
          <p className="ranking-note">
            Fortune de chaque joueur : Munny en poche et épargne à la banque,
            intérêts compris.
          </p>
        )}
        {dropTab && (
          <p className="ranking-note">
            Total des points des cartes tirées dans les{' '}
            {tab === 'drops' ? 'boosters normaux' : 'Boosters hivernaux'} du 1er
            décembre au {dropEnd} : Commun 1 · Rare 2 · Épique 4 · Légendaire 10
            · Mythique 25 · Secret 60, holographique ×2.{' '}
            <strong>Le top 3 sera récompensé à la fin de la période.</strong>
          </p>
        )}
        {rows.length ? (
          <ol className="ranking">
            {rows.map((row, i) => (
              <li
                key={row.id}
                className={`${row.id === playerId ? 'me' : ''} ${dropTab && i < 3 ? 'podium' : ''}`}
              >
                <span className="ranking-place">{i + 1}</span>
                <Link href={`/profile/${row.id}`}>{row.name}</Link>
                <small>
                  {row.reward
                    ? `+${row.reward.toLocaleString('fr-FR')} Munny`
                    : dropTab && i < 3
                      ? '🏆 Récompense de fin de période'
                      : (row.detail ?? '')}
                </small>
                <strong>
                  {row.value.toLocaleString('fr-FR')} {unit}
                </strong>
              </li>
            ))}
          </ol>
        ) : (
          <p>
            {tab === 'season'
              ? 'Personne n’a encore marqué de points ce mois-ci.'
              : dropTab
                ? 'Aucun booster ouvert sur la période pour l’instant.'
                : 'Aucun joueur classé pour le moment.'}
          </p>
        )}
      </section>
    </>
  );
}
