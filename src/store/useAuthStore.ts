import type { Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { getAuthRedirectUrl, isSupabaseConfigured } from '../lib/env';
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
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      set({ error: mapAuthError(error.message) });
    }

    set({
      session: data.session,
      user: data.session?.user ?? null,
      initialized: true,
      loading: false,
      localMode: false,
    });

    authSubscription?.unsubscribe();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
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
      const { error } = await supabase.auth.signOut();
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
