export type AuthMode = 'login' | 'register' | 'reset';
export type AuthField = 'email' | 'password' | 'confirm';

export const PASSWORD_MIN_LENGTH = 8;

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface AuthValues {
  email: string;
  password: string;
  confirm: string;
}

const FIELDS: Record<AuthMode, AuthField[]> = {
  login: ['email', 'password'],
  register: ['email', 'password', 'confirm'],
  reset: ['email'],
};

function fieldProgress(field: AuthField, { email, password, confirm }: AuthValues) {
  if (field === 'email') return isValidEmail(email) ? 1 : Math.min(email.trim().length, 8) / 16;
  if (field === 'password') return Math.min(password.length / PASSWORD_MIN_LENGTH, 1);
  if (confirm.length === 0 || !password.startsWith(confirm)) return 0;
  return confirm.length / password.length;
}

/** Wie weit das Formular ausgefüllt ist, von 0 bis 100. Erst bei 100 ist alles gültig. */
export function formProgress(mode: AuthMode, values: AuthValues) {
  const fields = FIELDS[mode];
  return (fields.reduce((sum, field) => sum + fieldProgress(field, values), 0) / fields.length) * 100;
}

/** Erstes Feld, das noch etwas braucht, samt Hinweis. */
export function firstProblem(mode: AuthMode, values: AuthValues): { field: AuthField; hint: string } | null {
  const field = FIELDS[mode].find((name) => fieldProgress(name, values) < 1);
  if (!field) return null;
  if (field === 'email') return { field, hint: 'Gib eine gültige E-Mail-Adresse ein, z. B. du@example.com.' };
  if (field === 'password') return { field, hint: `Das Passwort braucht mindestens ${PASSWORD_MIN_LENGTH} Zeichen.` };
  return { field, hint: 'Die beiden Passwörter stimmen noch nicht überein.' };
}
