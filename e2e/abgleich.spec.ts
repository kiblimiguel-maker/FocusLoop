import { devices, expect, test, type Browser, type Page, type Route } from '@playwright/test';

type Row = Record<string, any>;

const USER = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'du@example.com',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': 'content-range',
};

/** Verhält sich wie die echte Datenbank: höchstens 1000 Zeilen, updated_at setzt der Server. */
class FakeServer {
  tables: Record<string, Row[]> = { goals: [], daily_completions: [] };
  private clock = 0;

  stamp() {
    this.clock += 1;
    return new Date(Date.now() + this.clock).toISOString();
  }

  async handle(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (status: number, body: unknown, headers = {}) =>
      route.fulfill({ status, headers: { ...CORS, ...headers }, json: body });

    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname === '/auth/v1/token') {
      return reply(200, {
        access_token: 'test',
        refresh_token: 'test',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: USER,
      });
    }
    if (url.pathname.startsWith('/auth/')) return reply(200, USER);

    const rows = this.tables[url.pathname.replace('/rest/v1/', '')];
    const filters = [...url.searchParams].filter(([, value]) => value.startsWith('eq.'));
    const matches = rows.filter((row) => filters.every(([key, value]) => String(row[key]) === value.slice(3)));

    if (request.method() === 'GET') {
      const [column, direction] = (url.searchParams.get('order') ?? 'id.asc').split('.');
      const sorted = [...matches].sort((a, b) => String(a[column]).localeCompare(String(b[column])));
      if (direction === 'desc') sorted.reverse();
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Math.min(Number(url.searchParams.get('limit') ?? 1000), 1000);
      const page = sorted.slice(offset, offset + limit);
      return reply(200, page, { 'content-range': `${offset}-${offset + page.length - 1}/${matches.length}` });
    }

    const body = request.postDataJSON();
    if (request.method() === 'PATCH') {
      matches.forEach((row) => Object.assign(row, body, { updated_at: this.stamp() }));
    } else {
      const keys = (url.searchParams.get('on_conflict') ?? 'id').split(',');
      const existing = rows.find((row) => keys.every((key) => row[key] === body[key]));
      if (existing) Object.assign(existing, body, { updated_at: this.stamp() });
      else rows.push({ archived_at: null, ...body, updated_at: this.stamp() });
    }
    return route.fulfill({ status: 201, headers: CORS, body: '' });
  }
}

async function openDevice(browser: Browser, server: FakeServer, options = {}) {
  const context = await browser.newContext(options);
  await context.route('https://test.supabase.invalid/**', (route) => server.handle(route));
  const page = await context.newPage();
  await page.goto('/');
  await page.getByLabel('E-Mail').fill('du@example.com');
  await page.getByLabel('Passwort', { exact: true }).fill('nur-ein-test');
  await page.getByRole('button', { name: 'Einloggen' }).click();
  await expect(page.getByText('Tagesziele')).toBeVisible();
  return page;
}

const openGoal = (page: Page, title: string) => page.getByRole('button', { name: `${title} abhaken` });
const doneGoal = (page: Page, title: string) => page.getByRole('button', { name: `${title} als offen markieren` });
const goalCard = (page: Page, title: string) => openGoal(page, title).or(doneGoal(page, title));

async function addGoal(page: Page, title: string) {
  await page.getByLabel('Neues Ziel erstellen').click();
  await page.getByPlaceholder(/./).first().fill(title);
  await page.getByText('Speichern', { exact: true }).click();
  await expect(goalCard(page, title)).toBeVisible();
}

test('Ziele und Fortschritt erscheinen ohne Neuladen auf dem anderen Gerät', async ({ browser }) => {
  const server = new FakeServer();
  const { defaultBrowserType: _, ...phone } = devices['Pixel 5'];
  const mac = await openDevice(browser, server);
  const iphone = await openDevice(browser, server, phone);

  await addGoal(mac, 'Lesen');
  await expect(goalCard(iphone, 'Lesen')).toBeVisible();

  await goalCard(iphone, 'Lesen').click();
  await expect(doneGoal(mac, 'Lesen')).toBeVisible();

  await goalCard(mac, 'Lesen').click();
  await expect(openGoal(iphone, 'Lesen')).toBeVisible();

  await addGoal(iphone, 'Laufen');
  await expect(goalCard(mac, 'Laufen')).toBeVisible();
});

test('Offline gemachte Änderungen bleiben erhalten und werden nachgereicht', async ({ browser }) => {
  const server = new FakeServer();
  const mac = await openDevice(browser, server);
  const iphone = await openDevice(browser, server);
  await addGoal(mac, 'Lesen');
  await expect(goalCard(iphone, 'Lesen')).toBeVisible();

  await iphone.context().setOffline(true);
  await iphone.context().route('https://test.supabase.invalid/**', (route) => route.abort());
  await goalCard(iphone, 'Lesen').click();
  await addGoal(iphone, 'Offline-Ziel');
  await addGoal(mac, 'Laufen');
  await iphone.waitForTimeout(6000);
  await expect(doneGoal(iphone, 'Lesen')).toBeVisible();
  await expect(goalCard(iphone, 'Offline-Ziel')).toBeVisible();

  await iphone.context().setOffline(false);
  await iphone.context().unroute('https://test.supabase.invalid/**');
  await iphone.context().route('https://test.supabase.invalid/**', (route) => server.handle(route));

  for (const page of [iphone, mac]) {
    await expect(doneGoal(page, 'Lesen')).toBeVisible();
    await expect(goalCard(page, 'Offline-Ziel')).toBeVisible();
    await expect(goalCard(page, 'Laufen')).toBeVisible();
  }
});

test('Schnelles Antippen geht während des Abgleichs nicht verloren', async ({ browser }) => {
  const server = new FakeServer();
  const mac = await openDevice(browser, server);
  const iphone = await openDevice(browser, server);
  for (const title of ['Eins', 'Zwei', 'Drei']) await addGoal(mac, title);
  await expect(goalCard(iphone, 'Drei')).toBeVisible();

  await Promise.all([
    (async () => {
      await goalCard(mac, 'Eins').click();
      await goalCard(mac, 'Zwei').click();
    })(),
    goalCard(iphone, 'Drei').click(),
  ]);

  for (const page of [mac, iphone]) {
    for (const title of ['Eins', 'Zwei', 'Drei']) await expect(doneGoal(page, title)).toBeVisible();
  }
});

test('Auch mit mehr als 1000 Einträgen kommt der heutige Stand an', async ({ browser }) => {
  const server = new FakeServer();
  const id = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
  const today = await (async () => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  })();
  server.tables.goals.push({
    id: id(1), user_id: USER.id, title: 'Lesen', category: '', target_count: 1, icon: 'target', color: '#22c879',
    sort_order: 0, created_at: '2020-01-01T08:00:00+00:00', updated_at: server.stamp(), archived_at: null,
  });
  for (let index = 0; index <= 1500; index += 1) {
    const date = index === 1500 ? today : new Date(Date.UTC(2021, 0, 1 + index)).toISOString().slice(0, 10);
    server.tables.daily_completions.push({
      id: id(index + 10), user_id: USER.id, goal_id: id(1), date, completed: true, current_count: 1,
      completed_at: null, created_at: `${date}T08:00:00+00:00`, updated_at: server.stamp(),
    });
  }

  const mac = await openDevice(browser, server);
  await expect(doneGoal(mac, 'Lesen')).toBeVisible();
});

test('Umbenannte und gelöschte Ziele ändern sich auch auf dem anderen Gerät', async ({ browser }) => {
  const server = new FakeServer();
  const mac = await openDevice(browser, server);
  const iphone = await openDevice(browser, server);
  await addGoal(mac, 'Lesen');
  await expect(goalCard(iphone, 'Lesen')).toBeVisible();

  await iphone.getByRole('button', { name: 'Lesen bearbeiten' }).click();
  await iphone.getByPlaceholder(/./).first().fill('Buch lesen');
  await iphone.getByText('Speichern', { exact: true }).click();
  await expect(goalCard(mac, 'Buch lesen')).toBeVisible();

  await mac.getByRole('button', { name: 'Buch lesen bearbeiten' }).click();
  await mac.getByText(/löschen/i).first().click();
  await expect(goalCard(iphone, 'Buch lesen')).toHaveCount(0);
  await iphone.reload();
  await expect(iphone.getByText('Tagesziele')).toBeVisible();
  await expect(goalCard(iphone, 'Buch lesen')).toHaveCount(0);
});

test('Eine offene App lädt sich bei neuer Version einmal neu, aber nicht während einer Eingabe', async ({ browser }) => {
  const server = new FakeServer();
  const page = await openDevice(browser, server);
  await page.clock.install();
  await page.getByLabel('Neues Ziel erstellen').click();
  await page.getByPlaceholder(/./).first().fill('Angefangen');

  let checks = 0;
  await page.route('**/', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    checks += 1;
    const response = await route.fetch();
    return route.fulfill({ response, body: (await response.text()).replace(/index-[\w-]+\.js/, 'index-neu.js') });
  });
  let reloads = 0;
  page.on('load', () => (reloads += 1));

  await page.clock.runFor(130_000);
  expect(checks).toBe(0);
  await expect(page.getByPlaceholder(/./).first()).toHaveValue('Angefangen');

  await page.getByText('Speichern', { exact: true }).click();
  await expect(goalCard(page, 'Angefangen')).toBeVisible();
  await page.clock.runFor(70_000);
  await expect.poll(() => reloads).toBe(1);
  await expect(goalCard(page, 'Angefangen')).toBeVisible();

  const before = checks;
  await page.clock.runFor(130_000);
  await expect.poll(() => checks).toBeGreaterThan(before);
  expect(reloads).toBe(1);
});

test('Zählstand, Reihenfolge und Rückgängig kommen auf dem anderen Gerät an', async ({ browser }) => {
  const server = new FakeServer();
  const mac = await openDevice(browser, server);
  const iphone = await openDevice(browser, server);
  await addGoal(mac, 'Lesen');
  await mac.getByLabel('Neues Ziel erstellen').click();
  await mac.getByPlaceholder(/./).first().fill('Wasser');
  await mac.getByLabel('Öfter').click();
  await mac.getByText('Speichern', { exact: true }).click();

  await mac.getByLabel('Wasser weiterzählen, 0 von 2').click();
  await expect(iphone.getByLabel('Wasser weiterzählen, 1 von 2')).toBeVisible();

  await mac.getByLabel('Ziele sortieren').click();
  await mac.getByLabel('Wasser verschieben').press('ArrowUp');
  await mac.getByLabel('Sortieren beenden').click();
  await expect(iphone.getByRole('button', { name: / bearbeiten$/ }).first()).toHaveAccessibleName('Wasser bearbeiten');

  await mac.getByLabel('Lesen bearbeiten').click();
  await mac.getByText('Ziel löschen').click();
  await expect(goalCard(mac, 'Lesen')).toHaveCount(0);
  await mac.getByText('Rückgängig').click();
  await expect(goalCard(mac, 'Lesen')).toBeVisible();
  await expect.poll(() => server.tables.goals.map((goal) => goal.archived_at)).toEqual([null, null]);
  await iphone.waitForTimeout(6000);
  await expect(goalCard(iphone, 'Lesen')).toBeVisible();
});

test('Mit abgelaufener Sitzung startet die App ohne Internet trotzdem angemeldet', async ({ browser }) => {
  const server = new FakeServer();
  const page = await openDevice(browser, server);
  await addGoal(page, 'Lesen');
  await expect.poll(() => server.tables.goals.length).toBe(1);

  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token'))!;
    const session = JSON.parse(localStorage[key]);
    localStorage[key] = JSON.stringify({ ...session, expires_at: Math.floor(Date.now() / 1000) - 60 });
  });
  await page.context().route('https://test.supabase.invalid/**', (route) => route.abort());
  await page.reload();
  await expect(goalCard(page, 'Lesen')).toBeVisible();
  await goalCard(page, 'Lesen').click();
  await expect(doneGoal(page, 'Lesen')).toBeVisible();

  await page.context().unroute('https://test.supabase.invalid/**');
  await page.context().route('https://test.supabase.invalid/**', (route) => server.handle(route));
  await expect.poll(() => server.tables.daily_completions[0]?.completed, { timeout: 45_000 }).toBe(true);
});
