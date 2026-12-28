/** Merkt sich die App-Dateien auf dem Gerät, damit FocusLoop auch ohne Internet startet. */
export function enableOfflineStart() {
  if (__DEV__ || !('serviceWorker' in navigator)) return;

  navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((registration) => {
      // Beim ersten Besuch wurden die Dateien schon geladen, bevor der Service Worker lief
      const files = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((url) => url.startsWith(window.location.origin));
      registration.active?.postMessage({ type: 'keep', files });
    })
    .catch(() => undefined);
}
