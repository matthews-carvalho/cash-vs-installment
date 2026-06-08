import type { CurrencyCode } from '@/core/types';
import { CURRENCIES } from './currencies';

/** Format a numeric amount as currency using the currency's own locale. */
export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency];
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    // Fallback if Intl currency data is unavailable on the platform.
    return `${meta.symbol} ${amount.toFixed(2)}`;
  }
}

/** Format a decimal rate (e.g. 0.1475) as a percentage string (e.g. "14,75%"). */
export function formatPercent(rate: number, locale = 'pt-BR', fractionDigits = 2): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(rate);
  } catch {
    return `${(rate * 100).toFixed(fractionDigits)}%`;
  }
}

/** Format a plain number with grouping (used for amortization figures). */
export function formatNumber(value: number, locale = 'pt-BR', fractionDigits = 2): string {
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    return value.toFixed(fractionDigits);
  }
}

/** Format an ISO timestamp as a localized date-time string. */
export function formatDateTime(iso: string, locale = 'pt-BR'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
