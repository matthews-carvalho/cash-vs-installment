import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

import type { SavedCalculation } from '@/core/types';
import { isCurrencyCode } from '@/utils/currencies';

const HISTORY_KEY = 'cvi:history';

/**
 * Load all saved calculations, newest first. Tolerates missing or corrupt
 * storage by returning an empty list rather than throwing (NFR-10).
 */
export async function loadHistory(): Promise<SavedCalculation[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

/** Persist a new calculation and return the created entry. */
export async function addCalculation(
  entry: Omit<SavedCalculation, 'id' | 'savedAt'>,
): Promise<SavedCalculation> {
  const saved: SavedCalculation = {
    ...entry,
    id: Crypto.randomUUID(),
    savedAt: new Date().toISOString(),
  };
  const history = await loadHistory();
  await writeHistory([saved, ...history]);
  return saved;
}

export async function deleteCalculation(id: string): Promise<void> {
  const history = await loadHistory();
  await writeHistory(history.filter((e) => e.id !== id));
}

export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

async function writeHistory(entries: SavedCalculation[]): Promise<void> {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

function isValidEntry(value: unknown): value is SavedCalculation {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.savedAt === 'string' &&
    isCurrencyCode(e.currency) &&
    typeof e.cashPrice === 'number' &&
    typeof e.totalInstallment === 'number' &&
    typeof e.numberOfMonths === 'number' &&
    typeof e.yearlyInterestRate === 'number' &&
    (e.decision === 'CASH' || e.decision === 'INSTALLMENTS') &&
    typeof e.netAdvantage === 'number'
  );
}
