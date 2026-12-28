// Offline-Start für FocusLoop. Ziele und Anmeldung laufen nie hierüber, nur die Dateien der App.
const CACHE = 'focusloop-app-1';
const BUNDLE = /\/_expo\/static\/js\/web\/index-[\w-]+\.js$/;
const FILES = /^\/(_expo|assets|icons)\//;
const PAGE_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request('/', { cache: 'no-store' })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

async function keepFile(request, response) {
  // Fehlende Dateien beantwortet der Server mit der Startseite: die darf hier nicht landen
  if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
}

async function loadFile(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  await keepFile(request, response.clone());
  return response;
}

/** Entfernt Programmdateien, die die gespeicherte Startseite nicht mehr braucht. */
async function savePage(response) {
  const html = await response.clone().text();
  const cache = await caches.open(CACHE);
  const bundle = html.match(/\/_expo\/static\/js\/web\/index-[\w-]+\.js/)?.[0];
  if (!bundle) return;
  // Erst die neue Programmdatei sichern, dann die Seite: sonst passt offline beides nicht zusammen
  await loadFile(new Request(bundle));
  await cache.put('/', response);
  const requests = await cache.keys();
  await Promise.all(
    requests
      .filter((request) => {
        const { pathname } = new URL(request.url);
        return BUNDLE.test(pathname) && pathname !== bundle;
      })
      .map((request) => cache.delete(request))
  );
}

async function loadPage(event) {
  const network = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(savePage(response.clone()).catch(() => undefined));
    return response;
  });
  const saved = await caches.match('/');
  if (!saved) return network;
  return Promise.race([
    network.catch(() => saved),
    new Promise((resolve) => setTimeout(() => resolve(saved), PAGE_TIMEOUT_MS)),
  ]);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') event.respondWith(loadPage(event));
  else if (FILES.test(url.pathname)) event.respondWith(loadFile(event.request));
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'keep') return;
  event.waitUntil(
    Promise.allSettled(
      event.data.files.filter((file) => FILES.test(new URL(file).pathname)).map((file) => loadFile(new Request(file)))
    )
  );
});
