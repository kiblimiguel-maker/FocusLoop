export const DAYS_SHORT_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function toDateKey(date: Date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalTimestamp(date: Date = new Date()) {
  const dateKey = toDateKey(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${dateKey}T${hours}:${minutes}:${seconds}`;
}

export function parseDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(dateKey: string, amount: number) {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

export function getMonday(dateKey: string) {
  const date = parseDateKey(dateKey);
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toDateKey(date);
}

export function getWeekDates(dateKey: string) {
  const monday = getMonday(dateKey);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function getMonthDates(year: number, monthIndex: number) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, index) =>
    toDateKey(new Date(year, monthIndex, index + 1))
  );
}

export function getYearDates(year: number) {
  const start = toDateKey(new Date(year, 0, 1));
  const end = toDateKey(new Date(year, 11, 31));
  const dates: string[] = [];
  let cursor = start;

  while (cursor <= end) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return dates;
}

export function getElapsedDates(dates: string[], referenceDate = toDateKey()) {
  return dates.filter((date) => date <= referenceDate);
}

export function formatLongDate(dateKey: string) {
  return parseDateKey(dateKey).toLocaleDateString('de-DE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/** Kalenderwoche nach ISO: Der Donnerstag entscheidet, zu welchem Jahr die Woche gehört. */
export function getIsoWeek(dateKey: string) {
  const thursday = parseDateKey(addDays(getMonday(dateKey), 3));
  const firstThursday = parseDateKey(addDays(getMonday(`${thursday.getFullYear()}-01-04`), 3));
  return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

export function formatWeekRange(startDate: string) {
  const format = (dateKey: string) =>
    parseDateKey(dateKey).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  return `${format(startDate)} – ${format(addDays(startDate, 6))}`;
}

/** „Heute, 10:52“ statt eines technischen Zeitstempels. */
export function formatTimestamp(timestamp: string, today = toDateKey()) {
  const [date, time = ''] = timestamp.split('T');
  const day =
    date === today
      ? 'Heute'
      : date === addDays(today, -1)
        ? 'Gestern'
        : parseDateKey(date).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  return `${day}, ${time.slice(0, 5)}`;
}

export function formatMonthYear(year: number, monthIndex: number) {
  const value = new Date(year, monthIndex, 1).toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
  });
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getMonthDay(dateKey: string) {
  return parseDateKey(dateKey).getDate();
}

export function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
