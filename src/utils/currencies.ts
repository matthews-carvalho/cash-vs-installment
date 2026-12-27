import type { CurrencyCode } from '@/core/types';

/** Supported currencies, in display order. Each one needs its own tax rules (PRD §5.1.1). */
export const CURRENCY_CODES: CurrencyCode[] = ['BRL', 'USD', 'EUR', 'GBP', 'ARS'];

export const DEFAULT_CURRENCY: CurrencyCode = 'BRL';

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return CURRENCY_CODES.includes(value as CurrencyCode);
}
