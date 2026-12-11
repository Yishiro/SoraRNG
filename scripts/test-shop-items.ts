// Non-régression PostgreSQL : les 23 objets de boutique, achetés puis utilisés
// par le vrai chemin serveur (transaction, verrou, clé d'idempotence), et le
// cumul de tous les effets d'ouverture sur un même booster (boosts rare et
// holo, deux élixirs, Charme, Boussole, Scellé, Miroir, Contrat).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { applyTestMigrations } from './lib/test-migrations';
import type { Copy, Player } from '../src/game/core';
import { discoveryIds } from '../src/game/collection';
import { standardCards } from '../src/game/event-cards';
import { marketOffers, playerMarketOffers } from '../src/game/black-market';
import { shopItemIds, shopItems, type ShopItem } from '../src/game/shop-items';
import { parisDay, previousDay } from '../src/game/streak';
import { awakeningNeed } from '../src/game/workshop';
import { worlds } from '../src/game/worlds';

const schema = `sora_items_${randomUUID().replaceAll('-', '')}`;
const admin = new Pool({ connectionString: process.env.DATABASE_URL });
await admin.query(`CREATE SCHEMA "${schema}"`);
const url = new URL(process.env.DATABASE_URL!);
url.searchParams.set('options', `-c search_path=${schema}`);
process.env.DATABASE_URL = url.toString();
const { pool, ensurePlayer, mutate, snapshot, catalog } =
  await import('../src/server/game');
const { importCatalog } = await import('../src/server/catalog-import');
const { FinanceService } = await import('../src/server/finance');

const a = '600000000000000001';
const friend = '600000000000000002';
const state = async (id = a) => (await snapshot(id)).state as Player;
async function setState(change: Partial<Player>, id = a) {
  const s = await state(id);
  await pool.query('UPDATE "Player" SET state=$2 WHERE id=$1', [
    id,
    JSON.stringify({ ...s, ...change }),
  ]);
}
const act = (kind: string, payload: Record<string, unknown> = {}) =>
  mutate(a, randomUUID(), kind, payload) as Promise<Record<string, unknown>>;
const tested = new Set<ShopItem>();
// Achat puis utilisation : l'objet est débité du stock et du porte-monnaie.
async function buyAndUse(
  item: ShopItem,
  payload: Record<string, unknown> = {},
) {
  const before = await state();
  await act('shop', { item });
  const bought = await state();
  assert.equal(bought.munny, before.munny - shopItems[item].price, item);
  assert.equal(bought.items?.inventory[item], 1, item);
  await act('shop-item', { item, ...payload });
  const after = await state();
  assert.equal(after.items?.inventory[item], 0, `${item} consommé`);
  tested.add(item);
  return after;
}
const copy = (cardId: string, extra: Partial<Copy> = {}): Copy => ({
  id: randomUUID(),
  cardId,
  holo: false,
  level: 1,
  awakening: 0,
  locked: false,
  favorite: false,
  ...extra,
});

try {
  await applyTestMigrations(pool);
  await importCatalog(
    pool,
    await readFile('data/kingdom_hearts_catalogue_150.json', 'utf8'),
  );
  await ensurePlayer(a, 'Collectionneur');
  await ensurePlayer(friend, 'Ami');
  const cards = await catalog();
  const standard = standardCards(cards);
  const byId = new Map(standard.map((c) => [c.id, c]));
  const commons = standard.filter((c) => c.rarity === 'Commun');
  const rare = standard.find((c) => c.rarity === 'Rare')!;
  const day = parisDay(Date.now());
  await setState({ munny: 1_000_000, fragments: 5000, copies: [] });

  // 1. Premier booster : quelques découvertes pour le Miroir.
  await act('summon', { mode: 'single' });
  const known = discoveryIds(await state());
  const mirrorTarget = [...known][0];
  const missing = commons.find((c) => !known.has(c.id))!;
  const world = worlds.find((w) =>
    w.cards.some((id) => byId.get(id)?.rarity === 'Commun'),
  )!;

  // 2. Tous les effets d'ouverture cumulés sur un même booster.
  await buyAndUse('charme-provenance', { target: world.name });
  await buyAndUse('boussole-codex');
  await buyAndUse('scelle-anti-doublon');
  await buyAndUse('miroir-codex', { target: mirrorTarget });
  await buyAndUse('contrat-recherche', { target: missing.id });
  await setState({
    potions: { rare: 1, holo: 1, prisme: 1, 'roi-des-cartes': 1 },
  });
  for (const kind of ['rare', 'holo', 'prisme', 'roi-des-cartes'])
    await act('potion', { kind });
  const armed = await state();
  assert.deepEqual(Object.keys(armed.boosts ?? {}).sort(), ['holo', 'rare']);
  assert.deepEqual(armed.elixirCharges, { 'roi-des-cartes': 1, prisme: 1 });
  // Un effet déjà armé ne se réactive pas en double.
  await act('shop', { item: 'boussole-codex' });
  await assert.rejects(
    act('shop-item', { item: 'boussole-codex' }),
    /déjà active/,
  );
  const knownBefore = discoveryIds(armed);
  const fragmentsBefore = armed.fragments;
  const opened = (await act('summon', { mode: 'single' })) as {
    copies: Copy[];
    effects?: string[];
    holoRate: number;
    rates: number[];
    elixirs?: string[];
  };
  assert.equal(opened.effects?.length, 9, String(opened.effects));
  assert.deepEqual(opened.elixirs, ['roi-des-cartes', 'prisme']);
  // Prisme 5 % + potion holo 0,05 point ; Roi des cartes ×3 + Éclat rare.
  assert.equal(opened.holoRate, 505);
  assert.deepEqual(opened.rates, [8580, 660, 280, 360, 108, 12]);
  const pack = opened.copies.slice(0, 5);
  assert.equal(new Set(pack.map((c) => c.cardId)).size, 5, 'Scellé');
  assert.ok(
    pack.some((c) => !knownBefore.has(c.cardId)),
    'Boussole : une découverte',
  );
  const opened2 = await state();
  assert.ok(
    pack.some((c) => (world.cards as readonly string[]).includes(c.cardId)),
    'Charme : une carte du monde choisi',
  );
  assert.equal(opened2.items?.world, undefined);
  assert.equal(opened2.items?.compass, undefined);
  assert.equal(opened2.items?.unique, undefined);
  assert.equal(opened2.items?.mirror, undefined);
  assert.equal(opened2.elixirs, undefined);
  assert.equal(
    opened2.fragments - fragmentsBefore,
    pack.some((c) => c.cardId === mirrorTarget) ? 30 : 0,
    'Miroir : 30 fragments seulement si le modèle tombe',
  );
  // Les boosts restent actifs pour les ouvertures suivantes.
  assert.deepEqual(Object.keys(opened2.boosts ?? {}).sort(), ['holo', 'rare']);
  // Contrat : la carte est attribuée au dernier booster du compte à rebours.
  if (opened2.items?.research) {
    assert.equal(opened2.items.research.remaining, 9);
    await setState({
      items: {
        ...opened2.items,
        research: { cardId: missing.id, remaining: 1 },
      },
    });
    await act('summon', { mode: 'single' });
  }
  assert.ok(discoveryIds(await state()).has(missing.id), 'Contrat rempli');
  assert.equal((await state()).items?.research, undefined);

  // 3. Jeton de second choix : une carte du dernier booster standard.
  const last = (await state()).items!.lastStandard!;
  const replaced = (await state()).copies.find((c) => c.id === last[0])!;
  const s2 = await buyAndUse('jeton-second-choix', { target: replaced.id });
  assert.ok(!s2.copies.some((c) => c.id === replaced.id));
  const newest = s2.copies.at(-1)!;
  assert.equal(
    byId.get(newest.cardId)?.rarity,
    byId.get(replaced.cardId)?.rarity,
  );
  assert.notEqual(newest.cardId, replaced.cardId);

  // 4. Atelier : Catalyseur, Pochette de recyclage, Jeton de troc.
  const forged = copy(commons[0].id);
  const dupes = Array.from({ length: 11 }, () => copy(commons[1].id));
  const rareDupes = [copy(rare.id), copy(rare.id)];
  await setState({
    copies: [...(await state()).copies, forged, ...dupes, ...rareDupes],
  });
  await buyAndUse('catalyseur');
  const need = awakeningNeed(forged);
  let s = await state();
  await act('awaken', { copyId: forged.id, alternative: true });
  let after = await state();
  assert.equal(
    s.fragments - after.fragments,
    Math.ceil(need.fragments * 0.75),
    'Catalyseur : -25 %',
  );
  assert.equal(after.items?.catalyst, undefined);

  await buyAndUse('pochette-recyclage');
  s = await state();
  const r = (await act('recycle-many', {
    copyIds: dupes.slice(0, 3).map((c) => c.id),
  })) as { fragments: number };
  after = await state();
  assert.equal(after.items?.recycle, 7, 'Pochette : 3 doublons bonifiés');
  assert.equal(r.fragments % 3, 0);
  assert.equal(after.fragments - s.fragments, r.fragments);

  await buyAndUse('jeton-troc', { target: rareDupes[0].id });
  const exchange = (await state()).items!.exchange!;
  assert.equal(exchange.choices.length, 3);
  s = await state();
  await act('shop-item', {
    action: 'finish-exchange',
    target: exchange.choices[0],
  });
  after = await state();
  assert.equal(s.fragments - after.fragments, 10);
  assert.ok(!after.copies.some((c) => c.id === rareDupes[0].id));
  assert.ok(after.copies.some((c) => c.cardId === exchange.choices[0]));

  // 5. Marché noir : Bon de remise, Ticket de réservation, Clé, Loupe.
  await buyAndUse('bon-remise');
  const fragSlot = marketOffers(day, cards, a).find(
    (o) => o.type === 'fragments',
  )!;
  s = await state();
  await act('market', { slot: fragSlot.slot, day });
  after = await state();
  assert.equal(s.munny - after.munny, fragSlot.price - fragSlot.price / 10);
  assert.equal(after.items?.discount, undefined);

  const cardSlot = playerMarketOffers(day, cards, a, after).find(
    (o) => o.type === 'card',
  )!;
  await buyAndUse('ticket-reservation', { target: cardSlot.slot, day });
  assert.equal((await state()).items?.reservation?.offer.slot, cardSlot.slot);
  s = await state();
  await act('market', { slot: 7, day });
  after = await state();
  assert.equal(s.munny - after.munny, cardSlot.price);
  assert.equal(after.items?.reservation, undefined);

  await buyAndUse('cle-arriere-boutique');
  const extra = playerMarketOffers(day, cards, a, await state()).find(
    (o) => o.slot === 6,
  );
  assert.ok(extra, 'Clé : septième offre');
  await act('market', { slot: 6, day });

  const preview = (await buyAndUse('loupe-marchand')).items!.preview!;
  const tomorrow = marketOffers(preview.day, cards, a).find(
    (o) => o.type === 'card',
  )!;
  assert.equal(preview.cardId, tomorrow.type === 'card' && tomorrow.cardId);

  // 6. Missions : Sablier, Bon de rattrapage, Contrat de Moogle.
  await setState({ streak: { day: 4, last: previousDay(previousDay(day)) } });
  assert.equal(
    (await buyAndUse('sablier-rattrapage')).streak?.last,
    previousDay(day),
  );
  const ext = (await buyAndUse('bon-rattrapage')).items!.extension!;
  assert.ok(ext.progress > 0 && ext.until > ext.from);
  await buyAndUse('contrat-moogle', { target: 1 });
  await act('summon', { mode: 'single' });
  s = await state();
  assert.equal(s.items?.mission?.progress, 1);
  await act('shop-item', { action: 'claim-moogle' });
  after = await state();
  assert.equal(after.munny - s.munny, 400);
  assert.equal(after.items?.mission, undefined);

  // 7. Profil : vitrine, cadre, certificat, livre, échange, signature, dos.
  const shown = (await state()).copies.slice(0, 3);
  await act('showcase', { copies: shown.map((c) => c.id) });
  const framed = await buyAndUse('cadre-vitrine', {
    target: shown[0].id,
    theme: 'crepuscule',
  });
  assert.equal(framed.items?.frame, shown[0].id);
  assert.deepEqual(framed.items?.frames, ['crepuscule']);
  // Thème déjà possédé : réutilisable sans racheter.
  await act('shop-item', {
    item: 'cadre-vitrine',
    target: shown[1].id,
    theme: 'crepuscule',
  });
  assert.equal((await state()).items?.frame, shown[1].id);
  const cert = (await buyAndUse('certificat', { target: shown[0].id })).items!
    .certificates![shown[0].cardId];
  assert.ok(cert?.date, 'Certificat daté');
  const album = (
    await buyAndUse('livre-vitrine', {
      copies: shown.map((c) => c.id),
      text: 'Mes favorites',
    })
  ).items!.album!;
  assert.equal(album.title, 'Mes favorites');
  assert.equal(album.copies.length, 3);
  const trade = (
    await buyAndUse('vitrine-echange', { target: shown[2].id, wanted: rare.id })
  ).items!.trade!;
  assert.deepEqual(trade, { copyId: shown[2].id, wanted: rare.id });
  const signed = await buyAndUse('encre-signature', {
    target: shown[2].id,
    text: 'Sora',
  });
  assert.equal(
    signed.copies.find((c) => c.id === shown[2].id)?.signature,
    'Sora',
  );
  assert.equal(
    (await buyAndUse('dos-booster', { theme: 'arendelle' })).items?.back,
    'arendelle',
  );
  await buyAndUse('sceau-don', { text: 'Joyeux Noël !' });
  const finance = new FinanceService(pool);
  const gift = await finance.action(a, `don:${randomUUID()}`, 'donate', {
    recipient: friend,
    amount: 100,
  });
  assert.equal(gift.giftSeal, 'Joyeux Noël !');
  assert.equal((await state()).items?.gift, undefined);

  assert.deepEqual(
    shopItemIds.filter((id) => !tested.has(id)),
    [],
    'tous les objets testés',
  );
  console.log(
    `PASS: les ${shopItemIds.length} objets de boutique fonctionnent, effets d'ouverture cumulés (2 boosts, 2 élixirs, 5 objets) sur un même booster.`,
  );
} finally {
  await pool.end();
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
