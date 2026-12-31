/**
 * The yearly returns that the app suggests, so people don't have to look them up (PRD §5.1.6).
 * storage/reference-rates.ts gets them from the Central Bank of Brazil. The other countries have
 * none, and their users type the rate.
 */

import type { Country, Investment } from './types';

/** The effective Selic rate, practically the same as the CDI, and the savings account (poupança). */
export type ReferenceCode = 'SELIC' | 'SAVINGS';

export interface ReferenceRate {
  /** Effective yearly rate in percent, with at most two decimals, e.g. 13.65. */
  percent: number;
  /** The last day it is about (YYYY-MM-DD). */
  date: string;
}

export type ReferenceRates = Partial<Record<ReferenceCode, ReferenceRate>>;

/** The reference rate of one kind of investment. */
export interface Reference extends ReferenceRate {
  code: ReferenceCode;
  /** The investment usually earns this rate, so the app fills it in. Otherwise it only informs. */
  isTypical: boolean;
}

const REFERENCES: Partial<
  Record<Country, Partial<Record<Investment, Pick<Reference, 'code' | 'isTypical'>>>>
> = {
  BR: {
    TAXED: { code: 'SELIC', isTypical: true },
    // LCI and LCA usually earn less than the CDI, and there is no official figure for how much.
    LCI_LCA: { code: 'SELIC', isTypical: false },
    EXEMPT: { code: 'SAVINGS', isTypical: true },
  },
};

/** The Central Bank reviews the Selic about every 45 days, so an older rate may be outdated. */
export const MAX_AGE_IN_DAYS = 30;

/** `null` if the investment has no reference rate, or if the device only has an old one. */
export function referenceFor(
  country: Country,
  investment: Investment,
  rates: ReferenceRates,
  today: string,
): Reference | null {
  const reference = REFERENCES[country]?.[investment];
  const rate = reference && rates[reference.code];
  if (!rate) return null;
  const age = (Date.parse(today) - Date.parse(rate.date)) / 86_400_000;
  return age <= MAX_AGE_IN_DAYS ? { ...reference, ...rate } : null;
}
