export type Day = { y: number; m: number; d: number };

const pad = (n: number, length = 2) => String(n).padStart(length, '0');
const utc = ({ y, m, d }: Day) => {
  const date = new Date(Date.UTC(2000, m, d));
  date.setUTCFullYear(y, m, d);
  return date;
};
const fromUtc = (date: Date): Day => ({
  y: date.getUTCFullYear(),
  m: date.getUTCMonth(),
  d: date.getUTCDate()
});

export const dayKey = ({ y, m, d }: Day) => `${pad(y, 4)}-${pad(m + 1)}-${pad(d)}`;

export function readDay(value: string | null | undefined): Day | null {
  const found = value?.match(/^(\d{4,})-(\d\d)-(\d\d)/);
  if (!found) return null;
  return { y: Number(found[1]), m: Number(found[2]) - 1, d: Number(found[3]) };
}

export const readTime = (value: string | null | undefined) =>
  value?.match(/T(\d\d:\d\d(?::\d\d)?)/)?.[1] ?? null;

export function today(now = new Date()): Day {
  return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
}

export function timeOf(now: Date, seconds: boolean) {
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return seconds ? `${time}:${pad(now.getSeconds())}` : time;
}

export function addDays(day: Day, by: number): Day {
  return fromUtc(utc({ ...day, d: day.d + by }));
}

export function addMonths({ y, m, d }: Day, by: number): Day {
  const first = fromUtc(utc({ y, m: m + by, d: 1 }));
  const last = fromUtc(utc({ y: first.y, m: first.m + 1, d: 0 })).d;
  return { ...first, d: Math.min(d, last) };
}

export function weekStart(locale: string | undefined): number {
  const info = new Intl.Locale(
    locale ?? new Intl.DateTimeFormat().resolvedOptions().locale
  ) as Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  return (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1;
}

export function weekdayOf(day: Day) {
  return utc(day).getUTCDay();
}

export function monthGrid({ y, m }: Day, firstDay: number): Day[][] {
  const first = { y, m, d: 1 };
  const lead = (weekdayOf(first) - (firstDay % 7) + 7) % 7;
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, at) => addDays(first, week * 7 + at - lead))
  );
}

export function formatDay(day: Day, options: Intl.DateTimeFormatOptions, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(utc(day));
}

export function between(day: Day, min: Day | null, max: Day | null) {
  const key = dayKey(day);
  return (!min || key >= dayKey(min)) && (!max || key <= dayKey(max));
}

export function within(value: string, min: string, max: string) {
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}
