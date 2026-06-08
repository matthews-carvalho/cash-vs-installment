import type { CurrencyCode } from '@/core/types';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  /** BCP 47 locale used for Intl number formatting. */
  locale: string;
}

/**
 * Supported currencies (PRD §5.1). The selector changes the symbol/formatting
 * only — no exchange-rate conversion is performed (PRD §9).
 */
export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  BRL: { code: 'BRL', symbol: 'R$', locale: 'pt-BR' },
  USD: { code: 'USD', symbol: '$', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', locale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', locale: 'en-GB' },
  ARS: { code: 'ARS', symbol: '$', locale: 'es-AR' },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export const DEFAULT_CURRENCY: CurrencyCode = 'BRL';

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCIES;
}
