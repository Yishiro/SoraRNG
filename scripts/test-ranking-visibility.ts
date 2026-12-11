// Non-régression PostgreSQL : un compte listé dans RANKING_HIDDEN_IDS
// n'apparaît dans aucun classement (saison, drops, collection hivernale,
// top Munny), alors que les autres joueurs restent classés.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import type { Player } from '../src/game/core';
import { dropRanking } from '../src/game/drop-ranking';
import { rankWealth, rankWinterCollection } from '../src/game/rankings';
import { seasonId } from '../src/game/seasons';

const schema = `sora_hidden_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: process.env.DATABASE_URL });
await admin.query(`CREATE SCHEMA "${schema}"`);
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('options', `-c search_path=${schema}`);
process.env.DATABASE_URL = url.toString();
const visible = '300000000000000011';
const hidden = '300000000000000012';
process.env.RANKING_HIDDEN_IDS = hidden;
const { pool, ensurePlayer, mutate, snapshot, catalog } =
  await import('../src/server/game');
const { importCatalog } = await import('../src/server/catalog-import');
const { dropStandings } = await import('../src/server/drop-ranking');
const { visiblePlayers } = await import('../src/server/rankings');
const { seasonStandings } = await import('../src/server/seasons');

try {
  await applyTestMigrations(pool);
  await importCatalog(
    pool,
    await readFile('data/kingdom_hearts_catalogue_150.json', 'utf8'),
  );
  for (const id of [visible, hidden]) {
    await ensurePlayer(id, id === hidden ? 'Masqué' : 'Visible');
    const s = (await snapshot(id)).state as Player;
    await pool.query('UPDATE "Player" SET state=$2 WHERE id=$1', [
      id,
      JSON.stringify({ ...s, munny: 50000, discoveries: ['KH-151'] }),
    ]);
    await mutate(id, randomUUID(), 'summon', { mode: 'single' });
  }
  const cards = await catalog();
  const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
  const players = await visiblePlayers(pool);
  const season = await seasonStandings(pool, seasonId(new Date()), cards);
  // Place les tirages de la fixture dans la fenêtre du classement des drops.
  await pool.query('UPDATE "Operation" SET "createdAt"=$1 WHERE kind=$2', [
    new Date(dropRanking.start),
    'summon',
  ]);
  const drops = await dropStandings(pool, cards, 'standard');
  for (const [name, list] of [
    ['top Munny', ids(rankWealth(players, Date.now()))],
    ['collection hivernale', ids(rankWinterCollection(players))],
    ['saison', ids(season)],
    ['drops', ids(drops)],
  ] as const) {
    assert.ok(list.includes(visible), `${name} : joueur visible absent`);
    assert.ok(!list.includes(hidden), `${name} : compte masqué présent`);
  }
  console.log(
    'PASS: comptes de RANKING_HIDDEN_IDS absents des classements (saison, drops, collection hivernale, top Munny).',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
