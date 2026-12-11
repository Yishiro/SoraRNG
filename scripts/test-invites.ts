// Non-régression PostgreSQL : récompenses d'invitation Discord. Montant réglé
// par serveur, versement unique par membre invité (même en concurrence),
// désactivation à 0, compte suspendu non crédité, journal financier tenu.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import type { Client } from 'discord.js';
import { applyTestMigrations } from './lib/test-migrations';
import { initialPlayer } from '../src/game/core';
import { InviteRewards } from '../bot/invites';

const schema = `sora_invites_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: process.env.DATABASE_URL });
await admin.query(`CREATE SCHEMA "${schema}"`);
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('options', `-c search_path=${schema}`);
const pool = new Pool({ connectionString: url.toString() });

try {
  await applyTestMigrations(pool);
  const rewards = new InviteRewards(pool, {} as Client);
  const guild = '400000000000000001';
  const inviter = '400000000000000002';
  const munny = async (id: string) =>
    (await pool.query('SELECT state FROM "Player" WHERE id=$1', [id])).rows[0]
      ?.state.munny as number | undefined;

  // Sans réglage : rien n'est versé ni consommé.
  assert.equal(
    await rewards.reward(guild, '500000000000000001', inviter, 'A'),
    0,
  );
  assert.equal(await munny(inviter), undefined);

  await pool.query(
    'INSERT INTO "InviteConfig" ("guildId",amount,"updatedBy") VALUES ($1,250,$2)',
    [guild, inviter],
  );
  const start = initialPlayer().munny;
  // Premier invité : l'invitant (sans compte) est créé et crédité.
  assert.equal(
    await rewards.reward(guild, '500000000000000002', inviter, 'A'),
    250,
  );
  assert.equal(await munny(inviter), start + 250);
  // Le même membre qui part et revient ne rapporte rien de plus, même en
  // arrivées simultanées.
  const again = await Promise.all(
    Array.from({ length: 5 }, () =>
      rewards.reward(guild, '500000000000000002', inviter, 'A'),
    ),
  );
  assert.deepEqual(again, [0, 0, 0, 0, 0]);
  // Plusieurs nouveaux invités simultanés : chacun payé une fois.
  const many = await Promise.all(
    ['500000000000000003', '500000000000000004', '500000000000000005'].map(
      (id) => rewards.reward(guild, id, inviter, 'A'),
    ),
  );
  assert.deepEqual(many, [250, 250, 250]);
  assert.equal(await munny(inviter), start + 1000);
  const ops = await pool.query(
    'SELECT count(*)::int AS n, sum(delta)::int AS total FROM "Operation" WHERE "playerId"=$1 AND kind=$2',
    [inviter, 'invite.reward'],
  );
  assert.deepEqual(ops.rows[0], { n: 4, total: 1000 });
  const audit = await pool.query(
    `SELECT count(*)::int AS n FROM "WalletLedger" WHERE "playerId"=$1 AND kind='invite.reward' AND source='discord'`,
    [inviter],
  );
  assert.equal(audit.rows[0].n, 4);

  // Montant à 0 : désactivé.
  await pool.query('UPDATE "InviteConfig" SET amount=0 WHERE "guildId"=$1', [
    guild,
  ]);
  assert.equal(
    await rewards.reward(guild, '500000000000000006', inviter, 'A'),
    0,
  );
  assert.equal(await munny(inviter), start + 1000);

  // Compte suspendu : invitation consommée, rien versé.
  await pool.query('UPDATE "InviteConfig" SET amount=300 WHERE "guildId"=$1', [
    guild,
  ]);
  const banned = '400000000000000003';
  await pool.query('INSERT INTO "Player" (id,name,state) VALUES ($1,$2,$3)', [
    banned,
    'B',
    JSON.stringify({ ...initialPlayer(), moderation: { suspended: true } }),
  ]);
  assert.equal(
    await rewards.reward(guild, '500000000000000007', banned, 'B'),
    0,
  );
  assert.equal(await munny(banned), start);
  assert.equal(
    await rewards.reward(guild, '500000000000000007', inviter, 'A'),
    0,
  );

  // Le montant est propre à chaque serveur.
  assert.equal(
    await rewards.reward(
      '400000000000000009',
      '500000000000000008',
      inviter,
      'A',
    ),
    0,
  );
  console.log(
    'PASS: invitations récompensées une seule fois par membre, montant par serveur, désactivation, compte suspendu, journal financier.',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
