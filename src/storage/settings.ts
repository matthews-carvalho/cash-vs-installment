import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CountryDefaults, FormDefaults } from '@/core/form';
import { OFFERED_CURRENCIES } from '@/core/offered';
import { COUNTRY_CODES, EURO_COUNTRIES, investmentsOf } from '@/core/tax-rules';
import type { Country } from '@/core/types';
import { isTaxAnswers } from '@/core/validate';
import { DEFAULT_CURRENCY } from '@/utils/currencies';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings extends FormDefaults {
  themePreference: ThemePreference;
}

const SETTINGS_KEY = 'cvi:settings';

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  defaultCurrency: DEFAULT_CURRENCY,
  defaultEuroCountry: null,
  countryDefaults: {},
};

/** Loads the settings. Missing or corrupt values go back to their defaults (NFR-10). */
export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    const stored: Record<string, any> = JSON.parse(raw ?? 'null') ?? {};
    const { themePreference, defaultCurrency, defaultEuroCountry, countryDefaults } = stored;
    return {
      themePreference: ['system', 'light', 'dark'].includes(themePreference)
        ? themePreference
        : DEFAULT_SETTINGS.themePreference,
      // Without its selector, nobody could change a currency that is no longer offered.
      defaultCurrency: OFFERED_CURRENCIES.includes(defaultCurrency)
        ? defaultCurrency
        : DEFAULT_SETTINGS.defaultCurrency,
      defaultEuroCountry: EURO_COUNTRIES.includes(defaultEuroCountry) ? defaultEuroCountry : null,
      countryDefaults: Object.fromEntries(
        COUNTRY_CODES.filter((country) =>
          isCountryDefaults(countryDefaults?.[country], country),
        ).map((country) => [country, countryDefaults[country]]),
      ),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Best effort: the settings still apply until the app closes.
  }
}

function isCountryDefaults(value: any, country: Country): value is CountryDefaults {
  return (
    typeof value === 'object' &&
    value !== null &&
    investmentsOf(country).includes(value.investment) &&
    typeof value.firstPaymentAtPurchase === 'boolean' &&
    isPartialAnswers(value.taxAnswers, country)
  );
}

/** Unlike a calculation, the defaults may leave questions unanswered. */
function isPartialAnswers(answers: unknown, country: Country): boolean {
  if (typeof answers !== 'object' || answers === null) return false;
  return isTaxAnswers({ ...COMPLETE_ANSWERS, ...answers }, country, investmentsOf(country)[0]);
}

const COMPLETE_ANSWERS = {
  federalRate: 0.22,
  stateRate: 0,
  incomeBand: 'BASIC',
  allowanceLeft: 0,
  churchTax: 0,
  customRate: 0,
};
