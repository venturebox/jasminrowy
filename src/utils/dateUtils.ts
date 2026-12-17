const MS_PER_DAY = 24 * 60 * 60 * 1000;

const DAY_NAMES_SHORT = ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'] as const;

const MONTH_NAMES = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
] as const;

/**
 * Parsuje datę YYYY-MM-DD do obiektu Date w UTC (północ UTC),
 * dzięki czemu arytmetyka dni jest całkowicie odporna na zmiany czasu (DST).
 */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Formatuje obiekt Date (UTC) do YYYY-MM-DD.
 */
export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Zwraca dzisiejszą datę lokalną użytkownika w formacie YYYY-MM-DD.
 */
export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Dodaje (lub odejmuje) liczbę dni do daty ISO YYYY-MM-DD.
 */
export function addDays(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDate(dt);
}

/**
 * Różnica w dniach: (toIso - fromIso).
 * Np. diffDays('2026-07-01', '2026-07-04') === 3.
 */
export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso).getTime();
  const b = parseIsoDate(toIso).getTime();
  return Math.round((b - a) / MS_PER_DAY);
}

/**
 * Generuje tablicę kolejnych dat ISO o długości `count` od `startIso`.
 */
export function getDateRange(startIso: string, count: number): string[] {
  return Array.from({ length: count }, (_, idx) => addDays(startIso, idx));
}

export function getDayOfMonth(iso: string): number {
  return parseIsoDate(iso).getUTCDate();
}

export function formatDayShort(iso: string): string {
  return DAY_NAMES_SHORT[parseIsoDate(iso).getUTCDay()];
}

export function isWeekend(iso: string): boolean {
  const day = parseIsoDate(iso).getUTCDay();
  return day === 0 || day === 6;
}

export function formatMonthYear(iso: string): string {
  const dt = parseIsoDate(iso);
  return `${MONTH_NAMES[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export const MONTH_NAMES_SHORT = [
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
  'Cze',
  'Lip',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
] as const;

export function getYearMonth(iso: string): { year: number; month: number } {
  const dt = parseIsoDate(iso);
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function getFirstOfMonthIso(year: number, monthIndex: number): string {
  return formatIsoDate(new Date(Date.UTC(year, monthIndex, 1)));
}

export function addMonthsToFirstOfMonth(iso: string, deltaMonths: number): string {
  const { year, month } = getYearMonth(iso);
  return formatIsoDate(new Date(Date.UTC(year, month + deltaMonths, 1)));
}

export function formatDatePl(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export interface MonthSpan {
  key: string;
  label: string;
  days: number;
}

/**
 * Grupuje tablicę dat według miesięcy, aby wyświetlić górny wiersz nagłówka osi X.
 */
export function groupDatesByMonth(dates: string[]): MonthSpan[] {
  const spans: MonthSpan[] = [];
  for (const iso of dates) {
    const key = iso.slice(0, 7);
    const last = spans[spans.length - 1];
    if (last && last.key === key) {
      last.days += 1;
    } else {
      spans.push({
        key,
        label: formatMonthYear(iso),
        days: 1,
      });
    }
  }
  return spans;
}

export function formatNightsPl(nights: number): string {
  if (nights === 1) return '1 noc';
  const mod10 = nights % 10;
  const mod100 = nights % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${nights} noce`;
  }
  return `${nights} nocy`;
}

export function formatCurrencyPl(amount: number): string {
  return `${amount.toLocaleString('pl-PL')} zł`;
}
