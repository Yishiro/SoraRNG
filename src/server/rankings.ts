// Lecture des joueurs visibles (non suspendus) pour les classements calculés
// à partir de leur état : collection hivernale et top Munny.
import type { Pool, PoolClient } from 'pg';
import type { RankedPlayer } from '../game/rankings';

export async function visiblePlayers(
  db: Pool | PoolClient,
): Promise<RankedPlayer[]> {
  const { rows } = await db.query(
    `SELECT id,name,state FROM "Player"
      WHERE COALESCE(state#>>'{moderation,suspended}','false')<>'true'`,
  );
  return rows as RankedPlayer[];
}
