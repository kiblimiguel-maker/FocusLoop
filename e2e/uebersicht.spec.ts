import { expect, test, type Page } from '@playwright/test';

async function addGoal(page: Page, title: string) {
  await page.getByLabel('Neues Ziel erstellen').click();
  await page.locator('input').first().fill(title);
  await page.getByText('Speichern').click();
  await expect(page.getByLabel(`${title} abhaken`)).toBeVisible();
}

test('Ring zeigt offene Ziele und schließt sich, Löschen geht im Dialog', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();
  await addGoal(page, 'Lesen');
  await addGoal(page, 'Laufen');
  await expect(page.getByText('Noch 2 offen')).toBeVisible();

  await page.getByLabel('Lesen abhaken').click();
  await expect(page.getByText('Noch 1 offen')).toBeVisible();
  await expect(page.getByLabel(/^Tag .*1 von 2 Zielen erledigt$/)).toHaveCount(1);

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByLabel('Laufen bearbeiten').click();
  await page.getByText('Ziel löschen').click();
  await expect(page.getByText('Speichern')).toHaveCount(0);
  await expect(page.getByLabel('Laufen abhaken')).toHaveCount(0);
  await expect(page.getByText('Geschafft', { exact: true })).toBeVisible();
});

test('Streak läuft über den Jahreswechsel weiter', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00'));
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();
  await addGoal(page, 'Lesen');
  await page.getByLabel('Lesen abhaken').click();
  await expect(page.getByText('Geschafft', { exact: true })).toBeVisible();

  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00'));
  await page.reload();
  await page.getByText('Lokal weiter testen').click();
  await page.getByLabel('Lesen abhaken').click();
  await expect(page.getByText('Streak', { exact: true }).locator('..')).toContainText('2');
});
