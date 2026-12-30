import type { CurrencyCode } from '@/core/types';
import i18n from '@/i18n';
import { toDate } from './date';

/** All formats follow the app's language, whatever the currency (PRD §5.1.1). */

const formatters = new Map<string, Intl.NumberFormat>();

/** Creating an Intl formatter is slow on phones, and one table needs thousands of numbers. */
function formatter(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = i18n.language + JSON.stringify(options);
  let cached = formatters.get(key);
  if (!cached) {
    cached = new Intl.NumberFormat(i18n.language, options);
    formatters.set(key, cached);
  }
  return cached;
}

/** Rounds for display, so that a tiny negative number never shows as −0.00. */
const round = (value: number, digits: number) => Number(value.toFixed(digits)) + 0;

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  return formatter({ style: 'currency', currency }).format(round(amount, 2));
}

/** The symbol as it appears in formatted amounts: R$, US$, €, £ or ARS in Portuguese. */
export function currencySymbol(currency: CurrencyCode): string {
  return formatCurrency(0, currency).replace(/[\d.,\s]/g, '');
}

export function formatNumber(value: number, digits = 2): string {
  return formatter({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    round(value, digits),
  );
}

/** Formats a decimal rate, e.g. 0.1475 as "14,75%". */
export function formatPercent(rate: number): string {
  return `${formatNumber(rate * 100)}%`;
}

/** Formats a tax rate with only the decimals it needs, e.g. "22,5%" or "26,375%". */
export function formatTaxRate(rate: number): string {
  return `${formatter({ maximumFractionDigits: 3 }).format(round(rate * 100, 3))}%`;
}

/** An amount as the user would type it, to fill or tidy up a field. */
export function amountText(value: number): string {
  return formatter({
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 10,
  }).format(value);
}

/** A decimal rate as the user would type it in a percentage field, e.g. 0.1475 as "14,75". */
export function percentText(rate: number): string {
  return formatter({ maximumFractionDigits: 8 }).format(round(rate * 100, 8));
}

/** Formats a YYYY-MM-DD date. */
export function formatDate(isoDate: string): string {
  return toDate(isoDate).toLocaleDateString(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Formats an ISO timestamp in the user's time zone. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
