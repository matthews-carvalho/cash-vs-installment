import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import type { CurrencyCode } from '@/core/types';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  ThemePreference,
  loadSettings,
  saveSettings,
} from '@/storage/settings';

interface SettingsContextValue {
  settings: AppSettings;
  /** True once persisted settings have been loaded from storage. */
  hydrated: boolean;
  /** Effective color scheme after applying the manual override. */
  resolvedScheme: 'light' | 'dark';
  setThemePreference: (pref: ThemePreference) => void;
  setDefaultCurrency: (currency: CurrencyCode) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function SettingsProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    loadSettings().then((loaded) => {
      if (active) {
        setSettings(loaded);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const resolvedScheme: 'light' | 'dark' =
    settings.themePreference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : settings.themePreference;

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      hydrated,
      resolvedScheme,
      setThemePreference: (pref) => update({ themePreference: pref }),
      setDefaultCurrency: (currency) => update({ defaultCurrency: currency }),
    }),
    [settings, hydrated, resolvedScheme],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}

/**
 * Resolved scheme without throwing when no provider is mounted (e.g. in tests
 * or isolated previews). Returns null when unavailable so callers can fall back.
 */
export function useOptionalResolvedScheme(): 'light' | 'dark' | null {
  return useContext(SettingsContext)?.resolvedScheme ?? null;
}
