# FocusLoop Deployment

## Empfohlene kostenlose Architektur

- Hosting: Cloudflare Pages
- Backend/Auth: Supabase Free Tier
- Build: Expo Web Export nach `dist`
- Offline: lokaler AsyncStorage Cache mit Sync-Warteschlange

## Cloudflare Pages

Build command:

```bash
npm run build:web
```

Output directory:

```text
dist
```

Environment variables:

```text
EXPO_PUBLIC_SUPABASE_URL=https://ynbcmnfpvwlxqohkcort.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-or-publishable-key>
```

Die `EXPO_PUBLIC_*` Werte werden beim Web-Build in die statische App eingebettet. Nach jeder Änderung an diesen Variablen muss Cloudflare Pages neu deployen.

Das Repo enthält `public/_redirects` für den SPA-Fallback und `public/_headers` für Security Header. Nach `npm run build:web` müssen beide Dateien im Ordner `dist` liegen.

## Supabase

1. Supabase Projekt im kostenlosen Tier erstellen.
2. SQL aus `supabase/migrations/202605230001_focusloop_core.sql` im SQL Editor ausführen oder per Supabase CLI deployen.
3. In Supabase Auth die erlaubten Redirect URLs setzen:

```text
http://localhost:8082
https://<deine-cloudflare-pages-domain>
https://<deine-custom-domain>
```

4. E-Mail Auth aktivieren. Für öffentliche Nutzung E-Mail Confirmations aktiv lassen.

## Vercel

Aktuelle kostenlose Live-URL:

```text
https://goal-tracker-app-fawn.vercel.app
```

Das Repo enthält `vercel.json` mit SPA-Rewrites und Security Headers. Setze in Vercel dieselben `EXPO_PUBLIC_*` Environment Variables und deploye anschließend neu.

Das Vercel-Projekt `goal-tracker-app` ist mit diesem GitHub-Repo verbunden:

- Jeder Push auf `main` geht automatisch live.
- Jeder andere Branch bekommt eine eigene Vorschau.
- Die `EXPO_PUBLIC_*` Variablen sind nur für Production gesetzt. Vorschauen laufen deshalb im lokalen Modus ohne echte Nutzerdaten.

## Lokale Production-Prüfung

```bash
npm run deploy:check
npm run test:e2e
```

`npm run test:e2e` baut die Web-App, startet den statischen `dist`-Server und prüft Desktop plus Mobile.

`npm run test:sync` prüft den Abgleich zwischen zwei Geräten gegen einen nachgestellten Server. Echte Daten sind nicht beteiligt.

## Security Notes

- Alle produktiven Tabellen haben Row Level Security.
- Jede Tabelle speichert `user_id` und Policies erlauben nur Zugriff auf die eigene Session.
- Der Supabase anon/publishable key ist für Clients gedacht.
- Der Service Role Key darf nie in Cloudflare Pages oder im Frontend gesetzt werden.
- Offline-Daten liegen geräte-lokal. Cloud Sync startet nach Login und erfolgreichem Supabase Setup.
