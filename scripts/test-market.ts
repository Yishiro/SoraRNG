// Non-régression PostgreSQL : marché noir (achat unique par jour, clé
// rejouée sans double débit, fonds insuffisants), potions (achat, boisson,
// effets cumulables, potions bonus des boosters) et classement des drops.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import type { Player } from '../src/game/core';
import { marketOffers, playerMarketOffers } from '../src/game/black-market';
import { isElixir } from '../src/game/potions';
import { holoRate, rates } from '../src/game/config';
import { parisDay } from '../src/game/streak';
import { dropPoints } from '../src/game/drop-ranking';
import { themedBoosters, themedStatus } from '../src/game/themed-boosters';

const schema = `sora_market_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: process.env.DATABASE_URL });
await admin.query(`CREATE SCHEMA "${schema}"`);
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('options', `-c search_path=${schema}`);
process.env.DATABASE_URL = url.toString();
const { pool, ensurePlayer, mutate, snapshot, catalog } =
  await import('../src/server/game');
const { importCatalog } = await import('../src/server/catalog-import');
const { dropStandings } = await import('../src/server/drop-ranking');

const prefix = `market-${randomUUID()}`;
const [a, b] = [`${prefix}-a`, `${prefix}-b`];
const state = async (id: string) => (await snapshot(id)).state as Player;
async function setState(id: string, change: Partial<Player>) {
  const s = await state(id);
  await pool.query('UPDATE "Player" SET state=$2 WHERE id=$1', [
    id,
    JSON.stringify({ ...s, ...change }),
  ]);
}

try {
  await applyTestMigrations(pool);
  await importCatalog(
    pool,
    await readFile('data/kingdom_hearts_catalogue_150.json', 'utf8'),
  );
  await ensurePlayer(a, 'Acheteur');
  await ensurePlayer(b, 'Fauché');
  await setState(a, { munny: 500000 });
  const cards = await catalog();
  const day = parisDay(Date.now());
  const offers = marketOffers(day, cards, a);

  // 1. Carte du jour : achat unique, clé rejouée sans double débit.
  const cardOffer = offers.find((o) => o.type === 'card')!;
  const key = randomUUID();
  const before = await state(a);
  await mutate(a, key, 'market', { slot: cardOffer.slot, day });
  await mutate(a, key, 'market', { slot: cardOffer.slot, day });
  const after = await state(a);
  assert.equal(after.munny, before.munny - cardOffer.price);
  assert.equal(after.copies.length, before.copies.length + 1);
  const bought = after.copies.at(-1)!;
  assert.equal(cardOffer.type === 'card' && bought.cardId, cardOffer.cardId);
  assert.ok(after.discoveries.includes(bought.cardId));
  await assert.rejects(
    mutate(a, randomUUID(), 'market', { slot: cardOffer.slot, day }),
    /déjà achetée/,
  );
  await assert.rejects(
    mutate(a, randomUUID(), 'market', { slot: 4, day: '2020-01-01' }),
    /plus en vente/,
  );
  await assert.rejects(
    mutate(b, randomUUID(), 'market', { slot: cardOffer.slot, day }),
    /insuffisant/,
  );
  assert.equal((await state(b)).copies.length, 0);

  // 2. Fragments et potions du marché, puis boisson (effets cumulables).
  const frag = offers.find((o) => o.type === 'fragments')!;
  const potRare = offers.find((o) => o.type === 'potion' && o.kind === 'rare')!;
  const potHolo = offers.find((o) => o.type === 'potion' && o.kind === 'holo')!;
  const f0 = (await state(a)).fragments;
  await mutate(a, randomUUID(), 'market', { slot: frag.slot, day });
  assert.equal((await state(a)).fragments, f0 + 20);
  await mutate(a, randomUUID(), 'market', { slot: potRare.slot, day });
  await mutate(a, randomUUID(), 'market', { slot: potHolo.slot, day });
  assert.deepEqual((await state(a)).potions, { rare: 1, holo: 1 });
  await mutate(a, randomUUID(), 'potion', { kind: 'rare' });
  const boosted = await state(a);
  assert.ok((boosted.boosts?.rare ?? 0) > Date.now());
  assert.equal(boosted.potions?.rare, 0);
  // La potion holo se cumule avec le boost rare déjà actif.
  await mutate(a, randomUUID(), 'potion', { kind: 'holo' });
  const both = await state(a);
  assert.deepEqual(Object.keys(both.boosts ?? {}).sort(), ['holo', 'rare']);
  assert.equal(both.potions?.holo, 0);

  // Effets affichés à l'ouverture (joueur b, pour ne pas fausser le
  // classement des drops du joueur a) : élixir et Boussole figés dans le
  // résultat, puis consommés par ce booster standard.
  const before3 = await state(b);
  await setState(b, {
    munny: 10000,
    boost: undefined,
    elixir: 'prisme',
    items: { ...(before3.items ?? { inventory: {} }), compass: true },
  });
  const opened = (await mutate(b, randomUUID(), 'summon', {
    mode: 'single',
  })) as { effects?: string[] };
  assert.ok(opened.effects?.some((e) => e.startsWith('Élixir du Prisme')));
  assert.ok(opened.effects?.includes('Boussole du Codex'));
  const after3 = await state(b);
  assert.equal(after3.elixir, undefined);
  assert.equal(after3.items?.compass, undefined);
  // Sans effet actif, le résultat n'en annonce aucun.
  const plain = (await mutate(b, randomUUID(), 'summon', {
    mode: 'single',
  })) as { effects?: string[] };
  assert.equal(plain.effects, undefined);

  // 3. Potions bonus des boosters : le compte suit les résultats.
  await setState(a, { boost: undefined, boosts: undefined });
  const p0 = (await state(a)).potions ?? {};
  let found = 0;
  const pulled: { cardId: string; holo: boolean }[] = [];
  for (let i = 0; i < 4; i++) {
    const r = (await mutate(a, randomUUID(), 'summon', { mode: 'multi' })) as {
      potions: string[];
      copies: { cardId: string; holo: boolean }[];
    };
    assert.ok(Array.isArray(r.potions));
    found += r.potions.length;
    pulled.push(...r.copies);
  }
  const p1 = (await state(a)).potions ?? {};
  assert.equal(
    (p1.rare ?? 0) + (p1.holo ?? 0),
    (p0.rare ?? 0) + (p0.holo ?? 0) + found,
  );

  // 4. Classement des drops (pendant la période du Booster hivernal).
  const winter = themedBoosters.find((x) => x.id === 'hiver-2026')!;
  if (themedStatus(winter, Date.now()).active) {
    const rarity = new Map(cards.map((c) => [c.id, c.rarity]));
    const expected = pulled.reduce(
      (sum, c) => sum + dropPoints(rarity.get(c.cardId)!, c.holo),
      0,
    );
    const standard = await dropStandings(pool, cards, 'standard');
    assert.equal(standard.find((r) => r.id === a)?.points, expected);
    assert.equal(standard.find((r) => r.id === a)?.cards, 200); // 4 × 10 boosters × 5 cartes
    const w = (await mutate(a, randomUUID(), 'summon', {
      mode: 'themed',
      booster: winter.id,
    })) as { copies: { cardId: string; holo: boolean }[] };
    const winterRows = await dropStandings(pool, cards, 'winter');
    assert.equal(
      winterRows.find((r) => r.id === a)?.points,
      w.copies.reduce(
        (sum, c) => sum + dropPoints(rarity.get(c.cardId)!, c.holo),
        0,
      ),
    );
    // Le booster hivernal ne compte pas dans la liste des boosters normaux.
    assert.equal(
      (await dropStandings(pool, cards, 'standard')).find((r) => r.id === a)
        ?.points,
      expected,
    );
  }
  // Les élixirs sont vendus dans un emplacement séparé et ne se cumulent pas.
  const elixirBuyer = Array.from(
    { length: 300 },
    (_, i) => `${prefix}-elixir-${i}`,
  ).find((id) =>
    playerMarketOffers(day, cards, id).some(
      (offer) => offer.type === 'potion' && offer.kind === 'roi-des-cartes',
    ),
  );
  assert.ok(elixirBuyer);
  const elixirOffer = playerMarketOffers(day, cards, elixirBuyer).find(
    (offer) => offer.type === 'potion' && isElixir(offer.kind),
  )!;
  await ensurePlayer(elixirBuyer, 'Élixirs');
  await setState(elixirBuyer, {
    munny: 50000,
    potions: { prisme: 1, rare: 1 },
  });
  const drinkKey = randomUUID();
  await mutate(elixirBuyer, randomUUID(), 'market', {
    slot: elixirOffer.slot,
    day,
  });
  assert.equal((await state(elixirBuyer)).munny, 50000 - elixirOffer.price);
  await mutate(elixirBuyer, drinkKey, 'potion', { kind: 'roi-des-cartes' });
  await mutate(elixirBuyer, drinkKey, 'potion', { kind: 'roi-des-cartes' });
  assert.equal((await state(elixirBuyer)).potions?.['roi-des-cartes'], 0);
  // Un même élixir ne se prépare qu'une fois par booster ; les boosts
  // restent achetables et se cumulent avec lui.
  await setState(elixirBuyer, {
    potions: { ...(await state(elixirBuyer)).potions, 'roi-des-cartes': 1 },
  });
  await assert.rejects(
    mutate(elixirBuyer, randomUUID(), 'potion', { kind: 'roi-des-cartes' }),
    /déjà prêt/,
  );
  await setState(elixirBuyer, {
    potions: { ...(await state(elixirBuyer)).potions, 'roi-des-cartes': 0 },
  });
  await assert.rejects(
    mutate(elixirBuyer, randomUUID(), 'summon', { mode: 'ticket' }),
    /Ticket insuffisant/,
  );
  assert.deepEqual((await state(elixirBuyer)).elixirs, ['roi-des-cartes']);
  const openKey = randomUUID();
  const payload = { mode: 'multi' };
  const opening = await mutate(elixirBuyer, openKey, 'summon', payload);
  assert.deepEqual(
    opening,
    await mutate(elixirBuyer, openKey, 'summon', payload),
  );
  assert.equal(opening.boostedBoosters, 1);
  assert.deepEqual(opening.rates, [8680, 560, 280, 360, 108, 12]);
  assert.deepEqual(opening.remainingOdds, { rates, holoRate });
  assert.equal((await state(elixirBuyer)).elixirs, undefined);
  await mutate(elixirBuyer, randomUUID(), 'potion', { kind: 'prisme' });
  const prism = await mutate(elixirBuyer, randomUUID(), 'summon', {
    mode: 'single',
  });
  assert.equal(prism.holoRate, 500);
  assert.deepEqual(prism.rates, rates);
  const regular = await mutate(elixirBuyer, randomUUID(), 'summon', {
    mode: 'single',
  });
  assert.equal(regular.holoRate, holoRate);
  assert.equal(regular.elixir, undefined);
  console.log(
    'PASS: marché noir, potions, élixirs sur un seul booster et classement des drops.',
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
