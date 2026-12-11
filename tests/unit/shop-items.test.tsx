// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { liveCatalog, parseSourceCatalog } from '../../src/game/catalog';
import { initialPlayer, type Player } from '../../src/game/core';
import {
  marketOffers,
  playerMarketOffers,
  reservedOffer,
} from '../../src/game/black-market';
import { marketItemPrice, shopState } from '../../src/game/shop-items';
import {
  addCopies,
  newCopy,
  recycledFragments,
  standardDraws,
  applyShopItem,
} from '../../src/server/shop-items';

const cards = liveCatalog(
  parseSourceCatalog(
    JSON.parse(readFileSync('data/kingdom_hearts_catalogue_150.json', 'utf8')),
  ).cards,
);
const now = Date.parse('2026-03-29T22:30:00+02:00');
const day = '2026-03-29';
const playerId = 'collector';
const use = (player: Player, payload: Record<string, unknown>, at = now) =>
  applyShopItem({} as never, playerId, player, cards, payload, at);

describe('objets de la boutique', () => {
  it('applique les probabilités de chaque booster à ses cinq cartes', () => {
    const player = initialPlayer();
    const base = { rates: [10000, 0, 0, 0, 0, 0], holoRate: 0 };
    const first = { rates: [0, 10000, 0, 0, 0, 0], holoRate: 10000 };
    const second = { ...first, holoRate: 0 };
    const { copies } = standardDraws(player, cards, 50, base, 5, [
      first,
      second,
    ]);
    expect(copies).toHaveLength(50);
    expect(copies.map((copy) => copy.holo)).toEqual([
      ...Array(5).fill(true),
      ...Array(45).fill(false),
    ]);
    expect(
      copies.map(
        (copy) => cards.find((card) => card.id === copy.cardId)?.rarity,
      ),
    ).toEqual([...Array(10).fill('Rare'), ...Array(40).fill('Commun')]);
  });
  it('applique les objets de booster au premier lot et conserve les taux de rareté', async () => {
    const player = initialPlayer();
    const items = shopState(player);
    items.inventory = {
      'charme-provenance': 1,
      'scelle-anti-doublon': 1,
      'boussole-codex': 1,
    };
    const common = cards.filter((card) => card.rarity === 'Commun');
    const wanted = common[0];
    player.discoveries = common.slice(1).map((card) => card.id);
    await use(player, { item: 'charme-provenance', target: 'Îles du Destin' });
    await use(player, { item: 'scelle-anti-doublon' });
    await use(player, { item: 'boussole-codex' });

    const { copies } = standardDraws(
      player,
      cards,
      50,
      { rates: [10000, 0, 0, 0, 0, 0], holoRate: 0 },
      5,
    );
    expect(copies).toHaveLength(50);
    expect(copies[0].cardId).toBe(wanted.id);
    expect(new Set(copies.slice(0, 5).map((copy) => copy.cardId)).size).toBe(5);
    expect(
      copies.every((copy) => common.some((card) => card.id === copy.cardId)),
    ).toBe(true);
    expect(items).not.toHaveProperty('compass');
    expect(items).not.toHaveProperty('unique');
    expect(items).not.toHaveProperty('world');
  });

  it('conserve à la fois le prix et la carte réservés après le renouvellement', async () => {
    const player = initialPlayer();
    shopState(player).inventory = {
      'cle-arriere-boutique': 2,
      'ticket-reservation': 1,
      'bon-remise': 1,
    };
    await use(player, { item: 'cle-arriere-boutique' });
    await expect(use(player, { item: 'cle-arriere-boutique' })).rejects.toThrow(
      'déjà révélée',
    );
    const offers = playerMarketOffers(day, cards, playerId, player);
    expect(offers.slice(0, 6)).toEqual(marketOffers(day, cards, playerId));
    const extra = offers[6];
    expect(extra.slot).toBe(6);
    await use(player, { item: 'ticket-reservation', day, target: extra.slot });
    await use(player, { item: 'bon-remise' });
    const reserved = reservedOffer(player, now + 3 * 3600000);
    expect(reserved?.offer).toEqual(extra);
    expect(marketItemPrice(reserved!.offer, player.items)).toBe(
      extra.price - Math.min(1000, Math.floor(extra.price / 10)),
    );
    expect(reservedOffer(player, now + 86400000)).toBeUndefined();
  });

  it('ne bonifie que les doublons recyclés et valide le troc avant de débiter', async () => {
    const player = initialPlayer();
    const rare = cards.find((card) => card.rarity === 'Rare')!;
    const original = newCopy(rare.id);
    const duplicate = newCopy(rare.id);
    const single = newCopy(cards.find((card) => card.rarity === 'Commun')!.id);
    addCopies(player, [original, duplicate, single]);
    const items = shopState(player);
    items.inventory = { 'pochette-recyclage': 1, 'jeton-troc': 1 };
    await use(player, { item: 'pochette-recyclage' });
    expect(recycledFragments(player, [single, duplicate], 5)).toBe(12);
    expect(items.recycle).toBe(9);
    await use(player, { item: 'jeton-troc', target: duplicate.id });
    const target = items.exchange!.choices[0];
    await expect(
      use(player, { action: 'finish-exchange', target }),
    ).rejects.toThrow('Fragments insuffisants');
    expect(player.copies).toContain(duplicate);
    player.fragments = 10;
    await use(player, { action: 'finish-exchange', target });
    expect(player.fragments).toBe(0);
    expect(player.copies).not.toContain(duplicate);
    expect(player.copies).toEqual(
      expect.arrayContaining([expect.objectContaining({ cardId: target })]),
    );
    expect(items.exchange).toBeUndefined();
  });

  it('un contrat attribue la cible à part des cinq cartes et une mission se réclame une fois', async () => {
    const player = initialPlayer();
    const target = cards.find((card) => card.rarity === 'Épique')!;
    const items = shopState(player);
    items.inventory = { 'contrat-recherche': 1, 'contrat-moogle': 1 };
    await use(player, { item: 'contrat-recherche', target: target.id });
    await use(player, { item: 'contrat-moogle', target: 3 });
    expect(items.research?.remaining).toBe(30);
    for (let i = 0; i < 3; i++) {
      const { copies, researchReward } = standardDraws(
        player,
        cards,
        50,
        { rates: [10000, 0, 0, 0, 0, 0], holoRate: 0 },
        5,
      );
      expect(copies).toHaveLength(50);
      expect(researchReward?.cardId).toBe(i === 2 ? target.id : undefined);
    }
    expect(items.research).toBeUndefined();
    await use(player, { action: 'claim-moogle' });
    await expect(use(player, { action: 'claim-moogle' })).rejects.toThrow(
      'incomplète',
    );
    expect(player.munny).toBe(800);
  });
});
