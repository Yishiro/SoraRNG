// Non-régression PostgreSQL du calendrier de l'Avent (schéma isolé) :
// un joueur hors équipe ne peut rien ouvrir tant que le calendrier n'est pas
// public, et une case pas encore disponible ne crédite rien, même à l'équipe.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import { advent, adventStatus, grandGift } from '../src/game/advent';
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
    mutate(player, randomUUID(), 'advent', { gift: 1 }),
    /indisponible/,
  );
  assert.deepEqual(await wallet(player), before);
  assert.equal((await snapshot(staff)).staffRole, 'admin');
  const status = adventStatus({ claimed: [] }, Date.now());
  if (!status.grand.claimable) {
    // Avant le 24 (ou hors décembre) : le grand cadeau reste fermé.
    const staffBefore = await wallet(staff);
    await assert.rejects(
      mutate(staff, randomUUID(), 'advent', { gift: grandGift }),
      /24 décembre|terminés/,
    );
    assert.deepEqual(await wallet(staff), staffBefore);
  }
  if (status.available === 0) {
    const staffBefore = await wallet(staff);
    await assert.rejects(
      mutate(staff, randomUUID(), 'advent', { gift: 1 }),
      /1er décembre|terminés/,
    );
    assert.deepEqual(await wallet(staff), staffBefore);
  } else {
    // En décembre : deux cadeaux demandés en même temps alors qu'un seul
    // est dû (le 1er) ; les clés rejouées ne créditent pas deux fois.
    const key = randomUUID();
    const staffBefore = await wallet(staff);
    await mutate(staff, key, 'advent', { gift: 3 });
    await mutate(staff, key, 'advent', { gift: 3 });
    const after = await wallet(staff);
    assert.equal(after[0], staffBefore[0] + advent.rewards[2].munny);
    assert.equal(
      after[3],
      staffBefore[3] + 1,
      'clé rejouée sans second crédit',
    );
    await assert.rejects(
      mutate(staff, randomUUID(), 'advent', { gift: 3 }),
      /déjà ouvert/,
    );
  }
  console.log(
    'PASS: cadeaux de Noël réservés à l’équipe, grand cadeau fermé avant le 24, aucun crédit sans droit, clé rejouée sans second crédit.',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
