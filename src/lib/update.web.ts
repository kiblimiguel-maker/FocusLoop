const BUNDLE = /\/_expo\/static\/js\/web\/index-[\w-]+\.js/;
const TRIED_KEY = 'focusloop:update-versucht';
const CHECK_INTERVAL_MS = 60_000;

let lastCheck = 0;

function isBusy() {
  const active = document.activeElement;
  return Boolean(
    active?.matches('input, textarea, [contenteditable="true"]') || document.querySelector('[aria-modal="true"]')
  );
}

/**
 * Apps im Dock und auf dem Home-Bildschirm wachen nur auf und laden nicht neu.
 * Gibt es online eine neue Version, lädt sich die App deshalb selbst neu, aber nie mitten in einer Eingabe.
 */
export async function updateIfOutdated() {
  if (Date.now() - lastCheck < CHECK_INTERVAL_MS || isBusy()) return;
  lastCheck = Date.now();

  try {
    const running = Array.from(document.scripts, (script) => script.src.match(BUNDLE)?.[0]).find(Boolean);
    const response = await fetch('/', { cache: 'no-store' });
    const latest = response.ok ? (await response.text()).match(BUNDLE)?.[0] : undefined;
    if (!running || !latest || running === latest) return;

    // Je Version höchstens ein Versuch, damit keine Endlosschleife entsteht
    if (sessionStorage.getItem(TRIED_KEY) === latest) return;
    if (isBusy()) {
      lastCheck = 0;
      return;
    }
    sessionStorage.setItem(TRIED_KEY, latest);
    window.location.reload();
  } catch {
    // Offline: beim nächsten Mal wieder versuchen
  }
}
