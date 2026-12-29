import { OFFERED_CURRENCIES } from '@/core/offered';
import type { CurrencyCode } from '@/core/types';

/** What the app can calculate with, in display order. Each one needs its own tax rules (PRD §5.1.1). */
export const CURRENCY_CODES: CurrencyCode[] = ['BRL', 'USD', 'EUR', 'GBP', 'ARS'];

export const DEFAULT_CURRENCY: CurrencyCode = 'BRL';

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return CURRENCY_CODES.includes(value as CurrencyCode);
}

/** The offered currencies, plus the ones of calculations saved while the app offered more. */
export function currencyChoices(inUse: CurrencyCode[] = []): CurrencyCode[] {
  return CURRENCY_CODES.filter((code) => OFFERED_CURRENCIES.includes(code) || inUse.includes(code));
}
