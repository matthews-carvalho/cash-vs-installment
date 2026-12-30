import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

import { summarize } from '@/core/evaluate';
import { countryOf } from '@/core/tax-rules';
import type { Calculation, CurrentCalculation, SavedCalculation } from '@/core/types';
import { isCalculation } from '@/core/validate';
import { isCurrencyCode } from '@/utils/currencies';
import { toIsoDate } from '@/utils/date';

const HISTORY_KEY = 'cvi:history';
const CURRENT_KEY = 'cvi:current';

/** All saved calculations, newest first. The list is empty if the device can't read them. */
export function loadHistory(): Promise<SavedCalculation[]> {
  return readHistory().catch(() => []);
}

/**
 * Missing or corrupt data gives a shorter list instead of an error (NFR-10). A failed read does
 * give an error, because taking it for an empty history would make the next save replace it.
 */
async function readHistory(): Promise<SavedCalculation[]> {
  const stored = await read(HISTORY_KEY);
  if (!Array.isArray(stored)) return [];
  return stored
    .map(migrate)
    .filter(isSavedCalculation)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function findCalculation(id: string): Promise<SavedCalculation | null> {
  return (await loadHistory()).find((entry) => entry.id === id) ?? null;
}

/** A random UUID. Not from randomUUID, which browsers only have on secure pages. */
export function newId(): string {
  const bytes = Crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 1
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

/**
 * Adds a calculation to the history or, with the id of a saved one, takes its place. Rejects if the
 * device can't store it, so the screen can tell the user.
 */
export function saveCalculation(
  calculation: Calculation,
  name: string,
  id = newId(),
): Promise<SavedCalculation> {
  const saved: SavedCalculation = {
    ...calculation,
    ...summarize(calculation),
    id,
    name,
    savedAt: new Date().toISOString(),
  };
  return changeHistory((entries) => [saved, ...entries.filter((entry) => entry.id !== id)]).then(
    () => saved,
  );
}

export function deleteCalculation(id: string): Promise<void> {
  return changeHistory((entries) => entries.filter((entry) => entry.id !== id));
}

export function clearHistory(): Promise<void> {
  return afterLastChange(() => AsyncStorage.removeItem(HISTORY_KEY));
}

function changeHistory(
  change: (entries: SavedCalculation[]) => SavedCalculation[],
): Promise<void> {
  return afterLastChange(async () => {
    const entries = change(await readHistory());
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
  });
}

let lastChange: Promise<unknown> = Promise.resolve();

/** Changes run one after the other, so that two quick ones can't overwrite each other. */
function afterLastChange(change: () => Promise<void>): Promise<void> {
  const next = lastChange.then(change);
  lastChange = next.catch(() => {});
  return next;
}

/**
 * The calculation on the results screen is kept on the device so that reloading the web page
 * restores it. It isn't in the URL, because a reload would send it to the server (NFR-03).
 */
export async function saveCurrent(current: CurrentCalculation): Promise<void> {
  try {
    await AsyncStorage.setItem(CURRENT_KEY, JSON.stringify(current));
  } catch {
    // Only a reload needs it.
  }
}

export async function loadCurrent(): Promise<CurrentCalculation | null> {
  const stored = await read(CURRENT_KEY).catch(() => null);
  const { id, calculation } = (stored ?? {}) as { [Key in keyof CurrentCalculation]?: unknown };
  return typeof id === 'string' && isCalculation(calculation) ? { id, calculation } : null;
}

/** Gives `null` for missing or corrupt data. Rejects if the device can't read it. */
async function read(key: string): Promise<unknown> {
  const stored = await AsyncStorage.getItem(key);
  try {
    return JSON.parse(stored ?? 'null');
  } catch {
    return null;
  }
}

function isSavedCalculation(value: unknown): value is SavedCalculation {
  if (!isCalculation(value)) return false;
  const entry = value as { [Key in keyof SavedCalculation]?: unknown };
  return (
    typeof entry.id === 'string' &&
    typeof entry.name === 'string' &&
    typeof entry.savedAt === 'string' &&
    !Number.isNaN(Date.parse(entry.savedAt)) &&
    (entry.decision === 'CASH' || entry.decision === 'INSTALLMENTS') &&
    (entry.bestOffer === null || value.offers[entry.bestOffer as number] !== undefined)
  );
}

/**
 * Entries saved before PRD v1.5 have a single flat offer, no country and no tax. They also used
 * a formula that favored installments, so their results are recalculated.
 */
function migrate(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || 'offers' in value) return value;
  const old = value as Record<string, any>;
  if (!isCurrencyCode(old.currency) || Number.isNaN(Date.parse(old.savedAt))) return value;
  const country = countryOf(old.currency);
  const calculation: Calculation = {
    calculatedOn: toIsoDate(new Date(old.savedAt)),
    currency: old.currency,
    // The euro country is unknown, but a typed rate of 0% keeps the calculation tax-free.
    ...(country
      ? { country, investment: 'EXEMPT', taxAnswers: {} }
      : { country: 'OTHER_EURO', investment: 'TAXED', taxAnswers: { customRate: 0 } }),
    yearlyInterestRate: old.yearlyInterestRate,
    offers: [
      {
        store: null,
        cashPrice: old.cashPrice,
        totalInstallment: old.totalInstallment,
        numberOfMonths: old.numberOfMonths,
        downPayment: 0,
        firstPaymentAtPurchase: false,
      },
    ],
  };
  if (!isCalculation(calculation)) return value;
  const { id, name, savedAt } = old;
  return { id, name, savedAt, ...calculation, ...summarize(calculation) };
}
