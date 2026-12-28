import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { getAuthRedirectUrl, isSupabaseConfigured } from '../lib/env';
import { readJson } from '../lib/storage';
import { supabase } from '../lib/supabase';

type AuthSubscription = { unsubscribe: () => void };

interface AuthState {
  initialized: boolean;
  loading: boolean;
  localMode: boolean;
  session: Session | null;
  user: User | null;
  error: string | null;
  notice: string | null;
  authEnabled: boolean;

  initialize: () => Promise<void>;
  continueLocal: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<boolean>;
  updatePassword: (password: string) => Promise<boolean>;
  clearMessages: () => void;
}

let authSubscription: AuthSubscription | null = null;

const SESSION_WAIT_MS = 4000;

async function readStoredUser(): Promise<User | null> {
  const key = (supabase?.auth as unknown as { storageKey?: string } | undefined)?.storageKey;
  if (!key) return null;
  const stored = await readJson<{ user?: User } | null>(key, null);
  return stored?.user?.id ? stored.user : null;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function mapAuthError(message?: string) {
  const value = message?.toLowerCase() ?? '';
  if (value.includes('invalid login')) return 'E-Mail oder Passwort ist nicht korrekt.';
  if (value.includes('email not confirmed')) return 'Bitte bestätige zuerst deine E-Mail-Adresse.';
  if (value.includes('password')) return 'Das Passwort erfüllt die Anforderungen nicht.';
  if (value.includes('rate')) return 'Zu viele Versuche. Bitte warte kurz.';
  return message || 'Die Authentifizierung ist fehlgeschlagen.';
}

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  loading: false,
  localMode: false,
  session: null,
  user: null,
  error: null,
  notice: null,
  authEnabled: isSupabaseConfigured,

  initialize: async () => {
    if (get().initialized) return;

    if (!supabase) {
      set({
        initialized: true,
        localMode: false,
        notice: 'Supabase ist noch nicht konfiguriert. Cloud Sync ist noch nicht aktiv.',
      });
      return;
    }

    set({ loading: true, error: null });
    // Ohne Internet versucht Supabase bis zu 30 Sekunden lang, die Sitzung zu erneuern.
    // Dann mit dem gespeicherten Konto starten; abgeglichen wird, sobald die Sitzung wieder gilt.
    const result = await Promise.race([
      supabase.auth.getSession(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SESSION_WAIT_MS)),
    ]);
    const session = result?.data.session ?? null;
    const offline = !result || result.error?.name === 'AuthRetryableFetchError';
    if (result?.error && !offline) {
      set({ error: mapAuthError(result.error.message) });
    }

    set({
      session,
      user: session?.user ?? (offline ? await readStoredUser() : null),
      initialized: true,
      loading: false,
      localMode: false,
    });

    authSubscription?.unsubscribe();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      // Eine leere Sitzung heißt nur nach dem Abmelden wirklich „abgemeldet“
      if (!session && event !== 'SIGNED_OUT') return;
      set({
        session,
        user: session?.user ?? null,
        localMode: false,
      });
    });
    authSubscription = listener.subscription;
  },

  continueLocal: () => {
    set({
      localMode: true,
      session: null,
      user: null,
      error: null,
      notice: 'Lokaler Modus aktiv. Cloud Sync startet nach Supabase-Konfiguration und Login.',
    });
  },

  signIn: async (email, password) => {
    if (!supabase) {
      set({ error: 'Supabase ist noch nicht konfiguriert.' });
      return false;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      set({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      set({ loading: false, error: mapAuthError(error.message) });
      return false;
    }

    set({
      loading: false,
      session: data.session,
      user: data.user,
      localMode: false,
    });
    return true;
  },

  signUp: async (email, password) => {
    if (!supabase) {
      set({ error: 'Supabase ist noch nicht konfiguriert.' });
      return false;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      set({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
      return false;
    }

    if (password.length < 8) {
      set({ error: 'Das Passwort muss mindestens 8 Zeichen lang sein.' });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
      },
    });

    if (error) {
      set({ loading: false, error: mapAuthError(error.message) });
      return false;
    }

    set({
      loading: false,
      session: data.session,
      user: data.session?.user ?? null,
      localMode: false,
      notice: data.session
        ? 'Account erstellt. Willkommen bei FocusLoop.'
        : 'Account erstellt. Bitte bestätige deine E-Mail-Adresse.',
    });
    return true;
  },

  signOut: async () => {
    set({ loading: true, error: null });
    if (supabase && get().user) {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        set({ loading: false, error: mapAuthError(error.message) });
        return;
      }
    }

    set({
      session: null,
      user: null,
      loading: false,
      localMode: false,
    });
  },

  resetPassword: async (email) => {
    if (!supabase) {
      set({ error: 'Supabase ist noch nicht konfiguriert.' });
      return false;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmail(normalizedEmail)) {
      set({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: getAuthRedirectUrl(),
    });

    if (error) {
      set({ loading: false, error: mapAuthError(error.message) });
      return false;
    }

    set({
      loading: false,
      notice: 'Wir haben dir einen Link zur Passwort-Wiederherstellung gesendet.',
    });
    return true;
  },

  updatePassword: async (password) => {
    if (!supabase) {
      set({ error: 'Supabase ist noch nicht konfiguriert.' });
      return false;
    }

    if (password.length < 8) {
      set({ error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.' });
      return false;
    }

    set({ loading: true, error: null, notice: null });
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      set({ loading: false, error: mapAuthError(error.message) });
      return false;
    }

    set({
      loading: false,
      notice: 'Dein Passwort wurde aktualisiert.',
    });
    return true;
  },

  clearMessages: () => set({ error: null, notice: null }),
}));
