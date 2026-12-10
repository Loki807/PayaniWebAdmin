/**
 * Dates, times and money as Payani shows them: always in Sri Lanka time (Asia/Colombo, UTC+05:30 all year),
 * with the month and weekday names of the chosen language and Western digits.
 */
export const timeZone = 'Asia/Colombo';
const colomboOffsetMinutes = 330;

const locales: Record<string, string> = { en: 'en-LK', ta: 'ta-LK', si: 'si-LK' };

function locale(language: string): string {
  return locales[language] ?? 'en-LK';
}

export function formatDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(new Date(iso));
}

export function formatDateTime(iso: string, language: string): string {
  return `${formatDate(iso, language)}, ${formatTime(iso, language)}`;
}

/** LKR 1,250.00 in every language (Sri Lankan tickets and receipts write amounts this way). */
export function formatMoney(amount: number, currency = 'LKR'): string {
  const value = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${currency} ${value}`;
}

/** Today's date in Sri Lanka as yyyy-MM-dd. */
export function colomboToday(now = new Date()): string {
  return new Date(now.getTime() + colomboOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** A yyyy-MM-dd date shown in the chosen language, for example "Sat, 12 Dec". */
export function formatIsoDate(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(locale(language), {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** A Sri Lanka date and clock time as a UTC ISO string. */
export function colomboToUtc(isoDate: string, hour: number, minute: number): string {
  const [year, month, day] = isoDate.split('-').map(Number) as [number, number, number];
  return new Date(
    Date.UTC(year, month - 1, day, hour, minute) - colomboOffsetMinutes * 60_000,
  ).toISOString();
}

export function splitDuration(minutes: number): { hours: number; minutes: number } {
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/** The hour (0-23) of a UTC time in Sri Lanka, for the morning/afternoon/evening filters. */
export function colomboHour(iso: string): number {
  return new Date(Date.parse(iso) + colomboOffsetMinutes * 60_000).getUTCHours();
}

export function isIsoDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}
