import { test, expect, type Page } from '@playwright/test';
import { initialPlayer, type Player } from '../../src/game/core';

async function mock(page: Page, staffRole: 'admin' | 'player') {
  const player: Player = { ...initialPlayer(), claimed: ['advent:2026:1'] };
  const posts: { kind: string; payload: Record<string, unknown> }[] = [];
  await page.route('**/api/game', (route) => {
    if (route.request().method() === 'POST') {
      posts.push(route.request().postDataJSON());
      return route.fulfill({ json: { success: true } });
    }
    return route.fulfill({
      json: {
        id: '100000000000000001',
        name: 'Test',
        state: player,
        cards: [],
        history: [],
        missions: [],
        quests: [],
        staffRole,
      },
    });
  });
  await page.route('**/api/catalog', (r) => r.fulfill({ json: { cards: [] } }));
  await page.route('**/api/notifications', (r) =>
    r.fulfill({ json: { items: [], unread: 0 } }),
  );
  await page.route('**/api/listed-cards', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/recent-drops', (r) =>
    r.fulfill({ json: { drops: [] } }),
  );
  return posts;
}

for (const width of [1280, 375]) {
  test(`calendrier de l’Avent visible par l’équipe (${width})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-12-03T10:00:00+01:00') });
    const posts = await mock(page, 'admin');
    await page.goto('/advent');
    await expect(
      page.getByRole('heading', { name: /Calendrier de l’Avent/ }).first(),
    ).toBeVisible();
    await expect(page.getByText(/Aperçu réservé à l’équipe/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Case 1 ouverte/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Case 4, disponible le 4 décembre/ }),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Ouvrir la case 3' }).click();
    await expect
      .poll(() => posts.find((p) => p.kind === 'advent')?.payload)
      .toEqual({ day: 3 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
}

test('calendrier de l’Avent caché aux joueurs', async ({ page }) => {
  await mock(page, 'player');
  await page.goto('/advent');
  await expect(
    page.getByText('Cette page n’est pas encore disponible.'),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Calendrier de l’Avent/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Ouvrir la case/ }),
  ).toHaveCount(0);
});
