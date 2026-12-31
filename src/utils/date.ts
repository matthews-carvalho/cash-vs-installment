import i18n from '@/i18n';

/** Dates without a time are YYYY-MM-DD strings in the user's time zone. */

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function toIsoDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => toIsoDate(new Date());

export function toDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function daysBefore(isoDate: string, days: number): string {
  const date = toDate(isoDate);
  date.setDate(date.getDate() - days);
  return toIsoDate(date);
}

/** Adds the slashes while the user types only digits. */
export function maskDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/** Reads a typed date (day first in Portuguese). Returns `null` if it doesn't exist. */
export function parseDate(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const [day, month] = i18n.language.startsWith('pt') ? [match[1], match[2]] : [match[2], match[1]];
  const isoDate = `${match[3]}-${month}-${day}`;
  return toIsoDate(toDate(isoDate)) === isoDate ? isoDate : null;
}
