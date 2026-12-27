function readEnvValue(value: string | undefined) {
  return (value ?? '').trim();
}

function isPlaceholder(value: string) {
  const normalized = value.toLowerCase();
  return (
    !value ||
    normalized.includes('your-') ||
    normalized.includes('<') ||
    normalized.includes('>')
  );
}

function isUsableSupabaseUrl(value: string) {
  if (isPlaceholder(value)) return false;

  try {
    const url = new URL(value);
    const isLocalhost = ['localhost', '127.0.0.1'].includes(url.hostname);
    return url.protocol === 'https:' || (url.protocol === 'http:' && isLocalhost);
  } catch {
    return false;
  }
}

export const env = {
  supabaseUrl: readEnvValue(process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: readEnvValue(
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ),
};

export const isSupabaseConfigured = Boolean(
  isUsableSupabaseUrl(env.supabaseUrl) && !isPlaceholder(env.supabaseAnonKey)
);

export function getAuthRedirectUrl() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }

  return undefined;
}
