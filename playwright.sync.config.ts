import { defineConfig, devices } from '@playwright/test';

const port = process.env.PLAYWRIGHT_SYNC_PORT ?? '8093';
const baseURL = `http://127.0.0.1:${port}`;

// Eigener Build mit erfundener Supabase-Adresse. Der Test beantwortet alle Anfragen selbst,
// echte Daten sind nicht beteiligt. Eigener TMPDIR, damit die Adresse nicht im Metro-Cache landet.
export default defineConfig({
  testDir: './e2e',
  testMatch: 'abgleich.spec.ts',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  fullyParallel: true,
  use: { ...devices['Desktop Chrome'], baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: [
      'mkdir -p .expo/sync-tmp',
      'TMPDIR="$PWD/.expo/sync-tmp" npx expo export --platform web --output-dir .expo/dist-sync',
      `npx --yes serve .expo/dist-sync -l ${port}`,
    ].join(' && '),
    env: {
      EXPO_PUBLIC_SUPABASE_URL: 'https://test.supabase.invalid',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
