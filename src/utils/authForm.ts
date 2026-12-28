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

/** Erstes Feld, das noch etwas braucht. */
export function nextField(mode: AuthMode, values: AuthValues): AuthField | null {
  return FIELDS[mode].find((name) => fieldProgress(name, values) < 1) ?? null;
}

/** Erstes Feld, das noch etwas braucht, samt Hinweis. */
export function firstProblem(mode: AuthMode, values: AuthValues): { field: AuthField; hint: string } | null {
  const field = nextField(mode, values);
  if (!field) return null;
  if (field === 'email') return { field, hint: 'Gib eine gültige E-Mail-Adresse ein, z. B. du@example.com.' };
  if (field === 'password') return { field, hint: `Das Passwort braucht mindestens ${PASSWORD_MIN_LENGTH} Zeichen.` };
  return { field, hint: 'Die beiden Passwörter stimmen noch nicht überein.' };
}

/** Satz unter dem Logo, der durch das Formular führt. Ohne Eingaben bleibt der Leitspruch stehen. */
export function guideText(mode: AuthMode, values: AuthValues): string | null {
  if (formProgress(mode, values) === 0) return null;
  const field = nextField(mode, values);
  if (field === 'email') return 'Deine E-Mail macht den Anfang.';
  if (field === 'password') return mode === 'register' ? 'Jetzt ein Passwort ausdenken.' : 'Jetzt noch dein Passwort.';
  if (field === 'confirm') return 'Passwort wiederholen, dann ist der Ring zu.';
  return 'Ring geschlossen. Los geht’s!';
}

/** Kurzer Stand neben der Feldbezeichnung, während ein neues Passwort entsteht. */
export function passwordStatus(field: AuthField, { password, confirm }: AuthValues): string | null {
  if (field === 'password' && password.length > 0 && password.length < PASSWORD_MIN_LENGTH) {
    return `Noch ${PASSWORD_MIN_LENGTH - password.length} Zeichen`;
  }
  if (field === 'confirm' && confirm.length > 0 && !password.startsWith(confirm)) return 'Weicht ab';
  return null;
}

// Reihenfolge = Reihenfolge der Vorschläge
const MAIL_DOMAINS = [
  'gmail.com', 'icloud.com', 'outlook.com', 'gmx.ch', 'gmx.de', 'gmx.net', 'gmx.at', 'web.de', 'bluewin.ch',
  'hotmail.com', 'yahoo.com', 'yahoo.de', 't-online.de', 'proton.me', 'live.com', 'me.com', 'mail.com', 'ymail.com',
];

/** Ein Zeichen zu viel, zu wenig, falsch oder zwei benachbarte vertauscht. */
function isOneSlip(a: string, b: string) {
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const restA = a.slice(start);
  const restB = b.slice(start);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

/** Passende Mail-Anbieter ab dem @, auch bei einem Tippfehler wie gmial.com. */
export function domainSuggestions(email: string, limit = 2): string[] {
  const match = /^[^\s@]+@([^\s@]*)$/.exec(email.trim().toLowerCase());
  if (!match) return [];
  const typed = match[1];
  if (MAIL_DOMAINS.includes(typed)) return [];
  const started = MAIL_DOMAINS.filter((domain) => domain.startsWith(typed));
  const found = started.length > 0 || !typed.includes('.')
    ? started
    : MAIL_DOMAINS.filter((domain) => isOneSlip(typed, domain));
  return found.slice(0, limit);
}

export function withDomain(email: string, domain: string) {
  return `${email.trim().split('@')[0]}@${domain}`;
}
