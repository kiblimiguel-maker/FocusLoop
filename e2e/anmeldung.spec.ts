import { expect, test } from '@playwright/test';

test('Startanimation verschwindet und die Anmeldung reagiert auf Eingaben', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#boot')).toHaveCount(0);

  await page.getByRole('button', { name: 'Einloggen' }).click();
  await expect(page.getByText(/Gib eine gültige E-Mail-Adresse ein/)).toBeVisible();
  await expect(page.getByLabel('E-Mail')).toBeFocused();

  await page.getByLabel('E-Mail').fill('du@example.com');
  await expect(page.getByText(/Gib eine gültige E-Mail-Adresse ein/)).toHaveCount(0);
  await page.getByLabel('E-Mail').press('Enter');
  await expect(page.getByLabel('Passwort', { exact: true })).toBeFocused();

  await page.getByRole('tab', { name: 'Registrieren' }).click();
  await expect(page.getByText('Konto erstellen')).toBeVisible();
  await page.getByLabel('Passwort', { exact: true }).fill('geheim123');
  await page.getByLabel('Passwort bestätigen').fill('geheim124');
  await page.getByRole('button', { name: 'Registrieren' }).click();
  await expect(page.getByText(/stimmen noch nicht überein/)).toBeVisible();

  await page.getByRole('button', { name: 'Passwort anzeigen' }).click();
  await expect(page.getByLabel('Passwort', { exact: true })).not.toHaveAttribute('type', 'password');

  await page.getByRole('tab', { name: 'Einloggen' }).click();
  await page.getByText('Passwort vergessen?').click();
  await expect(page.getByText('Passwort zurücksetzen')).toBeVisible();
  await page.getByText('Zurück zum Einloggen').click();
  await expect(page.getByText('Willkommen zurück')).toBeVisible();
});

test('Anmeldung führt mit Vorschlägen bis zum geschlossenen Ring', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#boot')).toHaveCount(0);
  await expect(page.getByText('Kleine Ziele, jeden Tag. Schließ deinen Ring.')).toBeVisible();

  await page.getByLabel('E-Mail').fill('du@gmial.com');
  await page.getByRole('button', { name: '@gmail.com übernehmen' }).click();
  await expect(page.getByLabel('E-Mail')).toHaveValue('du@gmail.com');
  await expect(page.getByLabel('Passwort', { exact: true })).toBeFocused();
  await expect(page.getByText('Jetzt noch dein Passwort.')).toBeVisible();

  await page.getByRole('tab', { name: 'Registrieren' }).click();
  await page.getByLabel('Passwort', { exact: true }).fill('gehei');
  await expect(page.getByText('Noch 3 Zeichen')).toBeVisible();
  await page.getByLabel('Passwort', { exact: true }).fill('geheim123');
  await page.getByLabel('Passwort bestätigen').fill('gex');
  await expect(page.getByText('Weicht ab')).toBeVisible();
  await page.getByLabel('Passwort bestätigen').fill('geheim123');
  await expect(page.getByText(/Ring geschlossen/)).toBeVisible();
});

test('Tag in der Monatsansicht öffnet diesen Tag', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();
  await page.getByRole('tab', { name: 'Monat' }).click();
  await page.getByRole('button', { name: /^14\. öffnen/ }).click();
  await expect(page.getByText('Montag, 14. Dezember')).toBeVisible();
  await expect(page.getByText('Gestern')).toBeVisible();
});
