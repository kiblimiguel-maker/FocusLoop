import { useSyncExternalStore } from 'react';
import type { InstallState } from './install';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

const NONE: InstallState = { kind: 'none' };
let promptEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function detect(): InstallState {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone || window.matchMedia('(display-mode: standalone)').matches) return NONE;

  const agent = nav.userAgent;
  // iPads melden sich als Mac, haben aber einen Touchscreen
  const isIos = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && nav.maxTouchPoints > 1);
  const isSafari = /Safari\//.test(agent) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR/.test(agent);

  if (isIos) {
    return {
      kind: 'steps',
      steps: [
        ...(isSafari ? [] : ['Öffne diese Seite in Safari.']),
        'Tippe links in der Adressleiste auf das Menü und dann auf „Teilen“.',
        'Tippe auf „Mehr anzeigen“ und wähle „Zum Home-Bildschirm“.',
        'Tippe auf „Hinzufügen“.',
      ],
    };
  }
  if (isSafari) {
    return {
      kind: 'steps',
      steps: ['Öffne oben im Menü „Ablage“.', 'Wähle „Zum Dock hinzufügen“.', 'Klicke auf „Hinzufügen“.'],
    };
  }
  return NONE;
}

let state = detect();

function update(next: InstallState) {
  state = next;
  listeners.forEach((listener) => listener());
}

// Chrome und Edge melden sich, sobald sich die App installieren lässt
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event as InstallPromptEvent;
  update({ kind: 'prompt' });
});
window.addEventListener('appinstalled', () => {
  promptEvent = null;
  update(NONE);
});

async function install() {
  const event = promptEvent;
  if (!event) return;
  // Jede Meldung lässt sich nur einmal verwenden; nach einem Abbruch schickt der Browser eine neue
  promptEvent = null;
  await event.prompt();
  if (!promptEvent) update(detect());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useInstall() {
  return { state: useSyncExternalStore(subscribe, () => state), install };
}
