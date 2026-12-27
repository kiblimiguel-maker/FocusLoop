import { expect, test } from '@playwright/test';

test('local fallback goal flow, progress ring and statistics tabs', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByText('FocusLoop').first()).toBeVisible();
  await expect(page.getByText('Lokal weiter testen')).toBeVisible();

  await page.getByText('Lokal weiter testen').click();
  await expect(page.getByText('Tagesziele')).toBeVisible();
  await expect(page.getByText('Heute').first()).toBeVisible();

  await page.getByLabel('Vorheriger Tag').click();
  await expect(page.getByText('Gestern').first()).toBeVisible();
  await page.getByLabel('Nächster Tag').click();
  await expect(page.getByText('Heute').first()).toBeVisible();

  await page.getByText('Erstes Ziel erstellen').click();
  await page.getByPlaceholder('Tägliches Ziel').fill('30 Minuten Lernen');
  await page.getByText('Speichern').click();
  await expect(page.getByText('30 Minuten Lernen')).toBeVisible();

  await page.getByText('30 Minuten Lernen').click();
  await expect(page.getByText('100%').first()).toBeVisible();

  await page.getByText('Woche', { exact: true }).click();
  await expect(page.getByText('Wochendurchschnitt')).toBeVisible();

  await page.getByText('Monat', { exact: true }).click();
  await expect(page.getByText('Performance-Grid')).toBeVisible();

  await page.getByText('Jahr', { exact: true }).click();
  await expect(page.getByText(/Jahr \d{4}/)).toBeVisible();

  await page.getByText('Konto', { exact: true }).click();
  await expect(page.getByText('Cloud & Session')).toBeVisible();
  await page.getByText('Lokalen Modus verlassen').click();
  await expect(page.getByText('Lokal weiter testen')).toBeVisible();

  expect(consoleErrors).toEqual([]);
});
