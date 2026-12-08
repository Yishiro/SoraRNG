// Classement des meilleurs drops : total des points des cartes tirées dans
// les boosters (normaux ou hivernal) pendant la période du Booster hivernal.
import type { Pool, PoolClient } from 'pg';
import type { Card } from '../game/core';
import { dropPoints, dropRanking } from '../game/drop-ranking';
import { rankable } from './ranking-visibility';

export type DropRow = {
  id: string;
  name: string;
  points: number;
  cards: number;
  best: { cardId: string; holo: boolean } | null;
};

export async function dropStandings(
  db: Pool | PoolClient,
  cards: Card[],
  kind: 'standard' | 'winter',
  limit = 50,
): Promise<DropRow[]> {
  const modes =
    kind === 'winter' ? dropRanking.winterModes : dropRanking.standardModes;
  const { rows } = await db.query(
    `SELECT o."playerId" AS id,p.name,c.copy->>'cardId' AS "cardId",
            c.copy->>'holo'='true' AS holo,count(*)::int AS n,
            min(o."createdAt") AS first
       FROM "Operation" o JOIN "Player" p ON p.id=o."playerId"
       CROSS JOIN LATERAL jsonb_array_elements(
         CASE WHEN jsonb_typeof(o.result->'copies')='array'
         THEN o.result->'copies' ELSE '[]'::jsonb END) AS c(copy)
      WHERE o.kind='summon'
        AND o.request->>'mode'=ANY($1::text[])
        AND ($2::text IS NULL OR o.request->>'booster'=$2)
        AND o."createdAt">=$3 AND o."createdAt"<$4
        AND ${rankable('p')}
      GROUP BY 1,2,3,4`,
    [
      modes,
      kind === 'winter' ? dropRanking.booster : null,
      new Date(dropRanking.start),
      new Date(dropRanking.end),
    ],
  );
  const rarity = new Map(cards.map((c) => [c.id, c.rarity]));
  const players = new Map<
    string,
    DropRow & { first: number; bestPts: number }
  >();
  for (const r of rows as {
    id: string;
    name: string;
    cardId: string;
    holo: boolean;
    n: number;
    first: Date;
  }[]) {
    const pts = dropPoints(rarity.get(r.cardId) ?? 'Commun', r.holo);
    const p =
      players.get(r.id) ??
      ({
        id: r.id,
        name: r.name,
        points: 0,
        cards: 0,
        best: null,
        first: Infinity,
        bestPts: 0,
      } as DropRow & { first: number; bestPts: number });
    p.points += pts * r.n;
    p.cards += r.n;
    p.first = Math.min(p.first, new Date(r.first).getTime());
    if (pts > p.bestPts) {
      p.bestPts = pts;
      p.best = { cardId: r.cardId, holo: r.holo };
    }
    players.set(r.id, p);
  }
  // Égalité de points : le meilleur drop, puis le premier arrivé.
  return [...players.values()]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.bestPts - a.bestPts ||
        a.first - b.first ||
        a.id.localeCompare(b.id),
    )
    .slice(0, limit)
    .map(({ id, name, points, cards, best }) => ({
      id,
      name,
      points,
      cards,
      best,
    }));
}
