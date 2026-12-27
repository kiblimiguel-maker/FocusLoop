import { expect, test } from '@playwright/test';

test('desktop zeigt Menü links und Ziele neben dem Ring', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();

  const menu = (await page.getByRole('tab', { name: 'Woche' }).boundingBox())!;
  const ring = (await page.getByText('Streak', { exact: true }).boundingBox())!;
  const goals = (await page.getByText('Tagesziele').boundingBox())!;
  expect(menu.x + menu.width).toBeLessThan(ring.x);
  expect(goals.x).toBeGreaterThan(ring.x + ring.width);
  expect(goals.y).toBeLessThan(ring.y);
});

test('iphone zeigt Menü unten und ist installierbar', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();

  const menu = (await page.getByRole('tab', { name: 'Woche' }).boundingBox())!;
  const streak = (await page.getByText('Streak', { exact: true }).boundingBox())!;
  expect(menu.y).toBeGreaterThan(streak.y + streak.height);
  await expect(page).toHaveTitle('FocusLoop');

  const manifest = await (await request.get('/manifest.json')).json();
  expect(manifest.display).toBe('standalone');
  const icon = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute('href');
  expect((await request.get(icon!)).headers()['content-type']).toContain('image/png');
});
