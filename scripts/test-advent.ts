// Non-régression PostgreSQL du calendrier public de l’Avent.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import { advent } from '../src/game/advent';
import { adventStatus, grandGift } from '../src/game/advent-calendar-state';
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
  assert.equal((await snapshot(staff)).staffRole, 'admin');
  assert.equal((await snapshot(player)).staffRole, 'player');
  const status = adventStatus({ claimed: [] }, Date.now());
  if (!status.grand.claimable) {
    // Avant le 24 (ou hors décembre) : le grand cadeau reste fermé aux joueurs.
    const playerBefore = await wallet(player);
    await assert.rejects(
      mutate(player, randomUUID(), 'advent', { gift: grandGift }),
      /24 décembre|terminés/,
    );
    assert.deepEqual(await wallet(player), playerBefore);
  }
  if (status.available === 0) {
    const playerBefore = await wallet(player);
    await assert.rejects(
      mutate(player, randomUUID(), 'advent', { gift: 1 }),
      /1er décembre|terminés/,
    );
    assert.deepEqual(await wallet(player), playerBefore);
  } else {
    // Un joueur ordinaire reçoit le cadeau une seule fois par clé.
    const key = randomUUID();
    const playerBefore = await wallet(player);
    await mutate(player, key, 'advent', { gift: 3 });
    await mutate(player, key, 'advent', { gift: 3 });
    const after = await wallet(player);
    assert.equal(after[0], playerBefore[0] + advent.rewards[2].munny);
    assert.equal(
      after[3],
      playerBefore[3] + 1,
      'clé rejouée sans second crédit',
    );
    await assert.rejects(
      mutate(player, randomUUID(), 'advent', { gift: 3 }),
      /déjà ouvert/,
    );
  }
  // Administrateur : plusieurs cadeaux d'affilée, grand cadeau compris, sans
  // attendre ; chaque cadeau reste unique.
  const staffBefore = await wallet(staff);
  for (const gift of [5, 6, 7, grandGift])
    await mutate(staff, randomUUID(), 'advent', { gift });
  const staffAfter = await wallet(staff);
  assert.equal(
    staffAfter[0],
    staffBefore[0] +
      [5, 6, 7, grandGift].reduce(
        (sum, g) => sum + advent.rewards[g - 1].munny,
        0,
      ),
  );
  assert.equal(staffAfter[3], staffBefore[3] + 4);
  await assert.rejects(
    mutate(staff, randomUUID(), 'advent', { gift: 6 }),
    /déjà ouvert/,
  );
  console.log(
    'PASS: administrateur sans attente (une fois par cadeau), cadeaux de Noël accessibles aux joueurs, grand cadeau fermé avant le 24, aucun crédit sans droit, clé rejouée sans second crédit.',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
