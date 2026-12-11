import { expect, test } from '@playwright/test';
import { initialPlayer } from '../../src/game/core';
import { shopItemIds, shopItemImage } from '../../src/game/shop-items';

test('les 23 objets ont une illustration publiée', async ({ request }) => {
  expect(shopItemIds).toHaveLength(23);
  for (const id of shopItemIds) {
    const response = await request.get(shopItemImage(id));
    expect(response.ok(), id).toBe(true);
    expect(response.headers()['content-type'], id).toContain('image/webp');
  }
});

test('acheter et équiper un dos de booster sur mobile', async ({ page }) => {
  const player = initialPlayer();
  player.munny = 2500;
  player.items = { inventory: {} };
  await page.setViewportSize({ width: 375, height: 900 });
  await page.route('**/api/game', async (route) => {
    if (route.request().method() === 'POST') {
      const { kind, payload } = route.request().postDataJSON();
      expect(payload.item).toBe('dos-booster');
      if (kind === 'shop') {
        player.items!.inventory['dos-booster'] = 1;
        player.munny -= 1700;
      } else {
        expect(kind).toBe('shop-item');
        expect(payload.theme).toBe('arendelle');
        player.items!.inventory['dos-booster'] = 0;
        player.items!.backs = ['arendelle'];
        player.items!.back = 'arendelle';
      }
      return route.fulfill({ json: { success: true } });
    }
    return route.fulfill({
      json: {
        id: '100000000000000001',
        name: 'Test',
        state: player,
        cards: [],
        missions: [],
        history: [],
      },
    });
  });
  await page.goto('/shop');
  const shop = page.getByRole('region', { name: 'Objets de la boutique' });
  await expect(shop.getByRole('article')).toHaveCount(23);
  await shop.getByRole('button', { name: 'Profil', exact: true }).click();
  const card = shop.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Dos de booster', exact: true }),
  });
  await card.getByRole('button', { name: 'Acheter Dos de booster' }).click();
  await expect(card.getByText('En poche · 1')).toBeVisible();
  await card.getByRole('button', { name: 'Utiliser' }).click();
  await card.getByLabel('Thème').selectOption('arendelle');
  await card.getByRole('button', { name: 'Confirmer' }).click();
  await expect(shop.getByText('Dos de booster · Arendelle')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
