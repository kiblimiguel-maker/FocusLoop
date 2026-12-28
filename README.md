# FocusLoop

FocusLoop ist eine mobile-first Ziel-Tracking-App für tägliche Disziplin, Produktivität und ruhigen Fortschritt. Die App läuft als Expo/React-Native-Web-App, speichert offline lokal und kann mit Supabase Auth plus PostgreSQL für sichere Benutzerkonten und Cloud Sync verbunden werden.

## Funktionen

- tägliche Ziele erstellen, bearbeiten, sortieren, abhaken und löschen (mit „Rückgängig“)
- Ziele, die mehrmals am Tag zählen, zum Beispiel sechs Gläser Wasser
- Gesten: Ziel nach rechts wischen zählt, nach links löscht; über den Ring wischen wechselt den Tag; Woche, Monat und Jahr durchblättern
- Tastatur am Desktop: Pfeiltasten wechseln den Tag, `N` legt ein Ziel an
- startet nach dem ersten Besuch auch ohne Internet (`public/sw.js`)
- animierte Fortschrittsringe für Tag, Woche, Monat und Jahr
- Tagesnavigation für Nachträge, damit vergessene Tage nicht automatisch als 0 Prozent verloren gehen
- Wochenbalken, Monatsgrid und Jahres-Heatmap
- Streaks, Achievements und dezente Insights
- lokaler Offline-Modus ohne Backend
- Supabase Auth, persistente Sessions und Multi-User-Cloud-Sync, sobald Environment Variables gesetzt sind
- Cloudflare-Pages-kompatibler statischer Web-Build

## Tech Stack

- Expo SDK 54
- React 19 / React Native 0.81 / React Native Web
- TypeScript
- Zustand
- AsyncStorage für lokalen Offline-Speicher
- Supabase Auth und PostgreSQL für Cloud Sync
- Vitest für Unit Tests
- Playwright für Web-E2E-Tests

## Installation

```bash
npm install
```

## Lokale Entwicklung

```bash
npm run web
```

Die App kann auch ohne Supabase gestartet werden. Dann erscheint der lokale Testmodus und alle Daten bleiben geräte-lokal gespeichert.

## Environment Variables

Erstelle lokal eine `.env.local` Datei oder setze die Variablen in Vercel/Cloudflare Pages:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://ynbcmnfpvwlxqohkcort.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-or-publishable-key>
```

Wichtig: Der Supabase Service Role Key darf niemals im Frontend oder in Cloudflare Pages gesetzt werden.

## Supabase Setup

1. Kostenloses Supabase-Projekt erstellen.
2. Migration aus `supabase/migrations/202605230001_focusloop_core.sql` im Supabase SQL Editor ausführen.
3. In Supabase Auth die Redirect URLs setzen:

```text
http://localhost:8082
https://<deine-cloudflare-pages-domain>
https://<deine-custom-domain>
```

Die Migration erstellt `profiles`, `goals`, `daily_completions`, `streaks`, `achievements` und `statistics` mit Row Level Security. Jeder Nutzer sieht dadurch nur eigene Ziele, Check-ins, Streaks, Achievements und Statistiken.

## Checks

```bash
npm run typecheck
npm test
npm run test:e2e
npm run build:web
```

Für eine kompakte Deployment-Prüfung:

```bash
npm run deploy:check
```

## Production Build

```bash
npm run build:web
npm run serve:dist
```

Danach läuft der statische Build lokal auf:

```text
http://127.0.0.1:8082
```

## Deployment auf Cloudflare Pages

Cloudflare Pages Einstellungen:

- Framework preset: `None`
- Build command: `npm run build:web`
- Build output directory: `dist`
- Environment Variables: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Das Repo enthält:

- `wrangler.toml` mit `pages_build_output_dir = "dist"`
- `public/_redirects` für SPA-Fallback auf `index.html`
- `public/_headers` für grundlegende Security Headers und Asset-Caching

## Deployment auf Vercel

Das Repo enthält `vercel.json` für den statischen Expo-Web-Build:

- Build command: `npm run build:web`
- Output directory: `dist`
- Environment Variables: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Nach jeder Änderung an `EXPO_PUBLIC_*` Variablen muss die App neu deployed werden, weil Expo Web diese Werte beim Build einbettet.

## Bekannte Einschränkungen

- Ohne Supabase-Variablen läuft die App absichtlich nur im lokalen Offline-Modus.
- Cloud Sync benötigt die ausgeführte Supabase-Migration und korrekt gesetzte Auth Redirect URLs.
- E-Mail-Bestätigung und Passwort-Reset hängen von den Supabase-Auth-E-Mail-Einstellungen ab.
