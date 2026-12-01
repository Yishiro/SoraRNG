import { test, expect, type Page } from '@playwright/test';
import { initialPlayer, type Player } from '../../src/game/core';

async function mock(page: Page, staffRole: 'player' | null) {
  const player: Player = { ...initialPlayer(), claimed: ['advent:2026:7'] };
  const posts: { kind: string; payload: Record<string, unknown> }[] = [];
  await page.route('**/api/game', (route) => {
    if (!staffRole)
      return route.fulfill({
        status: 401,
        json: { error: 'Connexion Discord requise' },
      });
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      posts.push(body);
      // Le serveur confirme : le cadeau passe dans la liste des ouverts.
      player.claimed = [...player.claimed, `advent:2026:${body.payload.gift}`];
      return route.fulfill({
        json: {
          success: true,
          gift: body.payload.gift,
          munny: 4321,
          tickets: 0,
          fragments: 0,
        },
      });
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
  test(`cadeaux de Noël : choix du cadeau et révélation (${width})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date('2026-12-03T10:00:00+01:00') });
    const posts = await mock(page, 'player');
    await page.goto('/advent');
    await expect(
      page.getByRole('heading', { name: 'Cadeaux de Noël' }),
    ).toBeVisible();
    await expect(page.getByText(/À gagner au total/)).toHaveCount(0);
    await expect(page.getByText(/4[\s\u202f]321/)).toHaveCount(0);
    await expect(page.getByText(/2 cadeaux à ouvrir/)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Cadeau 7 ouvert/ }),
    ).toBeDisabled();
    await expect(
      page.getByRole('button', { name: /Grand cadeau, s’ouvre le 24/ }),
    ).toBeDisabled();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    const gifts = page.getByRole('button', { name: /^Ouvrir le cadeau \d+$/ });
    await expect(gifts).toHaveCount(22);
    if (width === 1280) {
      // Chaque coffre doit rester cliquable malgré les rangs rapprochés.
      const blocked = await gifts.evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const { x, y, width, height } = button.getBoundingClientRect();
            return !button.contains(
              document.elementFromPoint(x + width / 2, y + height / 2),
            );
          })
          .map((button) => button.getAttribute('aria-label')),
      );
      expect(blocked).toEqual([]);
    }
    await page.getByRole('button', { name: 'Ouvrir le cadeau 15' }).click();
    await expect
      .poll(() => posts.find((p) => p.kind === 'advent')?.payload)
      .toEqual({ gift: 15 });
    const dialog = page.getByRole('dialog', { name: 'Surprise !' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/4[\s\u202f]321/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Merci !' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(/1 cadeau à ouvrir/)).toBeVisible();
  });
}

test('calendrier consultable sans compte, ouverture réservée aux joueurs connectés', async ({
  page,
}) => {
  await mock(page, null);
  await page.goto('/advent');
  await expect(
    page.getByRole('heading', { name: 'Cadeaux de Noël' }),
  ).toBeVisible();
  await expect(
    page.getByText('Connectez-vous avec Discord pour ouvrir un cadeau.'),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Calendrier de l’Avent/ }),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: 'Ouvrir le cadeau 1', exact: true }),
  ).toBeDisabled();
});
