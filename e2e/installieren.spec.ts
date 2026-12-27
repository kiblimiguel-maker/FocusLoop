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

test.describe('iPhone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    viewport: { width: 402, height: 780 },
  });

  test('zeigt den Weg auf den Home-Bildschirm und im Jahr die aktuelle Woche', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
    await page.goto('/');
    await page.getByText('Lokal weiter testen').click();
    await page.getByRole('tab', { name: 'Konto' }).click();
    await expect(page.getByText(/wähle „Zum Home-Bildschirm“/)).toBeVisible();

    await page.getByRole('tab', { name: 'Jahr' }).click();
    await expect
      .poll(() =>
        page.evaluate(() => Math.max(...Array.from(document.querySelectorAll('div'), (element) => element.scrollLeft)))
      )
      .toBeGreaterThan(300);
  });

  test('nur das aktive Feld im Ziel-Dialog ist umrandet', async ({ page }) => {
    await page.goto('/');
    await page.getByText('Lokal weiter testen').click();
    await page.getByLabel('Neues Ziel erstellen').click();
    const title = page.getByPlaceholder('Tägliches Ziel');
    const category = page.getByPlaceholder('Optional');
    await category.click();
    await expect(category).toHaveCSS('outline-style', 'solid');
    await expect(category).toHaveCSS('outline-color', 'rgb(41, 180, 119)');
    await expect(title).toHaveCSS('outline-style', 'none');
  });

  test('Startbilder sind erreichbar', async ({ page, request }) => {
    await page.goto('/');
    const links = await page
      .locator('link[rel="apple-touch-startup-image"]')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('href')!));
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) {
      expect((await request.get(link)).headers()['content-type'], link).toContain('image/png');
    }
  });
});
