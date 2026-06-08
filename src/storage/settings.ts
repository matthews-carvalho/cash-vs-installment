import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CurrencyCode } from '@/core/types';
import { DEFAULT_CURRENCY, isCurrencyCode } from '@/utils/currencies';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  themePreference: ThemePreference;
  defaultCurrency: CurrencyCode;
}

const SETTINGS_KEY = 'cvi:settings';

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  defaultCurrency: DEFAULT_CURRENCY,
};

/** Load settings, tolerating missing or corrupt storage (NFR-10). */
export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      themePreference: isThemePreference(parsed.themePreference)
        ? parsed.themePreference
        : DEFAULT_SETTINGS.themePreference,
      defaultCurrency: isCurrencyCode(parsed.defaultCurrency)
        ? parsed.defaultCurrency
        : DEFAULT_SETTINGS.defaultCurrency,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Persisting settings is best-effort; ignore storage failures.
  }
}

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}
