import { expect, test, type Locator, type Page } from '@playwright/test';

async function start(page: Page, titles: string[] = []) {
  await page.goto('/');
  await page.getByText('Lokal weiter testen').click();
  await expect(page.getByText('Tagesziele')).toBeVisible();
  for (const title of titles) {
    await page.getByLabel('Neues Ziel erstellen').click();
    await page.getByPlaceholder('Tägliches Ziel').fill(title);
    await page.getByText('Speichern').click();
    await expect(page.getByLabel(`${title} abhaken`)).toBeVisible();
    await expect(page.getByText('Speichern')).toHaveCount(0);
  }
  // Der einmalige Wisch-Hinweis bewegt die erste Karte kurz selbst
  if (titles.length) await page.waitForTimeout(2600);
}

async function swipe(page: Page, target: Locator, dx: number, dy = 0) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(100);
}

const titles = (page: Page) => page.getByRole('button', { name: /(abhaken|als offen markieren)$/ });

test('Nach rechts wischen hakt ab, nach links löscht mit Rückgängig', async ({ page }) => {
  await start(page, ['Lesen', 'Laufen']);

  await swipe(page, page.getByLabel('Lesen abhaken'), 130);
  await expect(page.getByLabel('Lesen als offen markieren')).toBeVisible();
  await swipe(page, page.getByLabel('Laufen abhaken'), 40);
  await expect(page.getByText('Noch 1 offen')).toBeVisible();

  await swipe(page, page.getByLabel('Lesen als offen markieren'), -130);
  await expect(page.getByLabel('Lesen als offen markieren')).toHaveCount(0);
  await page.getByText('Rückgängig').click();
  await expect(page.getByLabel('Lesen als offen markieren')).toBeVisible();
  await expect(page.getByText('Noch 1 offen')).toBeVisible();
});

test('Wischen über den Ring wechselt den Tag, aber nicht in die Zukunft', async ({ page }) => {
  await start(page);
  const ring = page.getByText('Keine Ziele', { exact: true });
  await swipe(page, ring, 110);
  await expect(page.getByText('Gestern')).toBeVisible();
  await swipe(page, ring, -110);
  await expect(page.getByText('Gestern')).toHaveCount(0);
  await swipe(page, ring, -110);
  await expect(page.getByLabel('Nächster Tag')).toBeDisabled();
});

test('Ziele lassen sich am Griff sortieren und behalten die Reihenfolge', async ({ page }) => {
  await start(page, ['Eins', 'Zwei', 'Drei']);
  await page.getByLabel('Ziele sortieren').click();
  await swipe(page, page.getByLabel('Drei verschieben'), 0, -190);
  await page.waitForTimeout(400);
  await page.getByLabel('Zwei verschieben').press('ArrowUp');
  await page.getByLabel('Sortieren beenden').click();
  await expect(titles(page)).toHaveText([/Drei/, /Zwei/, /Eins/]);

  await page.reload();
  await page.getByText('Lokal weiter testen').click();
  await expect(titles(page)).toHaveText([/Drei/, /Zwei/, /Eins/]);
});

test('Mehrfach-Ziele zählen bis zum Tagesziel', async ({ page }) => {
  await start(page);
  await page.getByLabel('Neues Ziel erstellen').click();
  await page.getByPlaceholder('Tägliches Ziel').fill('Wasser');
  await page.getByLabel('Öfter').click();
  await page.getByLabel('Öfter').click();
  await page.getByText('Speichern').click();

  await page.getByLabel('Wasser weiterzählen, 0 von 3').click();
  await page.getByLabel('Wasser weiterzählen, 1 von 3').click();
  await page.getByLabel('Wasser eins zurück').click();
  await page.getByLabel('Wasser weiterzählen, 1 von 3').click();
  await expect(page.getByText('Noch 1 offen')).toBeVisible();
  await page.getByLabel('Wasser weiterzählen, 2 von 3').click();
  await expect(page.getByText('Geschafft', { exact: true })).toBeVisible();

  await page.reload();
  await page.getByText('Lokal weiter testen').click();
  await expect(page.getByLabel('Wasser als offen markieren')).toBeVisible();
});

test('Woche, Monat und Jahr lassen sich durchblättern', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00'));
  await start(page);
  await page.getByRole('tab', { name: 'Woche' }).click();
  await expect(page.getByText('Diese Woche')).toBeVisible();
  await page.getByLabel('Vorherige Woche').click();
  await expect(page.getByText('Letzte Woche')).toBeVisible();
  await expect(page.getByLabel('Nächste Woche')).toBeEnabled();

  await page.getByRole('tab', { name: 'Monat' }).click();
  await swipe(page, page.getByText('Beständigkeit aufbauen'), 110);
  await expect(page.getByText('November 2026')).toBeVisible();

  await page.getByRole('tab', { name: 'Jahr' }).click();
  await page.getByLabel('Vorheriges Jahr').click();
  await expect(page.getByText('Jahr 2025')).toBeVisible();
  await page.getByRole('tab', { name: 'Übersicht' }).click();
  await expect(page.getByText('Dienstag, 15. Dezember')).toBeVisible();
});

test('Der Ziel-Dialog lässt sich auf dem Handy herunterziehen', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await start(page);
  await page.getByLabel('Neues Ziel erstellen').click();
  await expect(page.getByText('Neues Ziel', { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await swipe(page, page.getByText('Neues Ziel', { exact: true }), 0, 40);
  await page.waitForTimeout(300);
  await expect(page.getByText('Speichern')).toBeVisible();
  await swipe(page, page.getByText('Neues Ziel', { exact: true }), 0, 220);
  await expect(page.getByText('Speichern')).toHaveCount(0);
});

test('Startet nach dem ersten Besuch auch ohne Internet', async ({ page, context }) => {
  await start(page, ['Lesen']);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const cache = await caches.open('focusloop-app-1');
        const files = (await cache.keys()).map((request) => new URL(request.url).pathname);
        return files.includes('/') && files.some((file) => /index-.*\.js$/.test(file)) && files.some((file) => file.endsWith('.ttf'));
      })
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByText('Lokal weiter testen').click();
  await expect(page.getByLabel('Lesen abhaken')).toBeVisible();
});
