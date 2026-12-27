import { expect, test } from '@playwright/test';

test('Chrome: Installieren-Knopf öffnet den Dialog des Browsers', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();
  await expect(page.getByText('Tagesziele')).toBeVisible();

  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & { prompt: () => Promise<void> };
    event.prompt = async () => {
      document.body.dataset.installed = 'gefragt';
    };
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Installieren' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-installed', 'gefragt');
  await expect(page.getByText('FocusLoop als App')).toHaveCount(0);
});

test('Icons aus Manifest und Seite sind erreichbar', async ({ request }) => {
  const manifest = await (await request.get('/manifest.json')).json();
  const files = [...manifest.icons.map((icon: { src: string }) => icon.src), '/icons/favicon.svg', '/icons/share.png'];
  for (const file of files) {
    expect((await request.get(file)).headers()['content-type'], file).toContain('image/');
  }
});

test.describe('Safari', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
    hasTouch: false,
  });

  test('zeigt den Weg ins Dock', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByText('Lokal weiter testen').click();
    await page.getByRole('button', { name: 'So geht’s' }).click();
    await expect(page.getByText('Wähle „Zum Dock hinzufügen“.')).toBeVisible();
  });
});
