// Calendar dates are 'YYYY-MM-DD' strings. Arithmetic is in UTC, so daylight saving cannot shift a day.
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** The date on the phone's clock at this instant. */
export function localDate(instant: Date = new Date()): DateKey {
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

const utc = (key: DateKey) => new Date(`${key}T00:00:00Z`);

export function addDays(key: DateKey, days: number): DateKey {
  const date = utc(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export const weekday = (key: DateKey) => utc(key).getUTCDay();

export function isDateKey(text: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(utc(text).getTime()) && utc(text).toISOString().startsWith(text)
  );
}

export function weekOf(key: DateKey, weekStartsOn: 0 | 1): DateKey[] {
  const start = addDays(key, -((weekday(key) - weekStartsOn + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Weeks of a month (month is 1 to 12). Days outside it are null. */
export function monthGrid(year: number, month: number, weekStartsOn: 0 | 1): (DateKey | null)[][] {
  const first = `${year}-${pad(month)}-01`;
  const lead = (weekday(first) - weekStartsOn + 7) % 7;
  const cells: (DateKey | null)[] = Array(lead).fill(null);
  for (let day = first; day.startsWith(first.slice(0, 7)); day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const monthName = (month: number) => MONTHS[month - 1];

/** "Wed 23 December" */
export function formatDate(key: DateKey, withYear = false): string {
  const [year, month, day] = key.split('-').map(Number);
  return `${WEEKDAYS[weekday(key)].slice(0, 3)} ${day} ${MONTHS[month - 1]}${withYear ? ` ${year}` : ''}`;
}

/** "24:10" or "1:02:03" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
