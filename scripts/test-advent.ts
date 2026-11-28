// Non-régression PostgreSQL du calendrier de l'Avent (schéma isolé) :
// un joueur hors équipe ne peut rien ouvrir tant que le calendrier n'est pas
// public, et une case pas encore disponible ne crédite rien, même à l'équipe.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import { adventStatus } from '../src/game/advent';
import type { Player } from '../src/game/core';

const schema = `sora_advent_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: process.env.DATABASE_URL });
await admin.query(`CREATE SCHEMA "${schema}"`);
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('options', `-c search_path=${schema}`);
process.env.DATABASE_URL = url.toString();
const staff = '300000000000000001';
const player = '300000000000000002';
process.env.ADMIN_DISCORD_IDS = staff;
process.env.MODERATOR_DISCORD_IDS = '';
const { pool, ensurePlayer, mutate, snapshot } =
  await import('../src/server/game');

try {
  await applyTestMigrations(pool);
  await pool.query(
    'INSERT INTO "Catalogue" (id,cards,version) VALUES ($1,$2,$3)',
    ['standard', '[]', 'test-only'],
  );
  await ensurePlayer(staff, 'Équipe');
  await ensurePlayer(player, 'Joueur');
  const wallet = async (id: string) => {
    const s = (await snapshot(id)).state as Player;
    return [s.munny, s.tickets, s.fragments, s.claimed.length];
  };
  const before = await wallet(player);
  await assert.rejects(
    mutate(player, randomUUID(), 'advent', { day: 1 }),
    /indisponible/,
  );
  assert.deepEqual(await wallet(player), before);
  assert.equal((await snapshot(staff)).staffRole, 'admin');
  const status = adventStatus({ claimed: [] }, Date.now());
  const open = status.days.find((d) => d.claimable);
  const locked = status.days.find((d) => !d.claimable);
  if (locked) {
    const staffBefore = await wallet(staff);
    await assert.rejects(
      mutate(staff, randomUUID(), 'advent', { day: locked.day }),
      /pas encore|déjà/,
    );
    assert.deepEqual(await wallet(staff), staffBefore);
  }
  if (open) {
    const key = randomUUID();
    const staffBefore = await wallet(staff);
    await mutate(staff, key, 'advent', { day: open.day });
    await mutate(staff, key, 'advent', { day: open.day });
    const after = await wallet(staff);
    assert.equal(after[0], staffBefore[0] + open.reward.munny);
    assert.equal(
      after[3],
      staffBefore[3] + 1,
      'rejouer la clé ne crédite pas deux fois',
    );
    await assert.rejects(
      mutate(staff, randomUUID(), 'advent', { day: open.day }),
      /déjà ouverte/,
    );
  }
  console.log(
    'PASS: calendrier de l’Avent réservé à l’équipe, case future refusée sans crédit, case ouverte une seule fois.',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
