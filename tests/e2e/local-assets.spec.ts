import { test, expect } from '@playwright/test';
test('private preview route remains loopback-only alongside owner-requested static images', async ({
  request,
}) => {
  const response = await request.get('/api/local-card-assets');
  expect(response.status()).toBe(200);
  const index = await response.json();
  const preview = {
    image: '/api/local-card-assets/KH-001',
    thumbnail: '/api/local-card-assets/KH-001?size=thumbnail',
  };
  expect(index['KH-001']).toEqual(preview);
  for (const url of Object.values(preview)) {
    const r = await request.get(url);
    expect(r.status(), url).toBe(200);
    expect(r.headers()['content-type']).toBe('image/webp');
    expect(r.headers()['cache-control']).toContain('no-store');
  }
  expect((await request.get('/assets/cards/KH-001.webp')).status()).toBe(200);
  expect((await request.get('/assets/cards/KH-089.webp')).status()).toBe(404);
  expect((await request.get('/api/local-card-assets/KH-999')).status()).toBe(
    404,
  );
  expect(
    (
      await request.get('/api/local-card-assets', {
        headers: { 'x-forwarded-for': '203.0.113.1' },
      })
    ).status(),
  ).toBe(404);
});
