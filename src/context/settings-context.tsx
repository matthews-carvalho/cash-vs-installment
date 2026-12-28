import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Appearance, Platform } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AppSettings } from '@/storage/settings';

interface SettingsContextValue {
  settings: AppSettings;
  /** True once the stored settings have been loaded. */
  hydrated: boolean;
  /** Effective color scheme after applying the manual override. */
  resolvedScheme: 'light' | 'dark';
  update: (patch: Partial<AppSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

export function SettingsProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    loadSettings().then((loaded) => {
      if (!active) return;
      setSettings(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const { themePreference } = settings;

  // For what the system draws itself: the bars around a dialog, and the keyboard on iOS.
  useEffect(() => {
    if (!hydrated || Platform.OS === 'web') return;
    Appearance.setColorScheme(themePreference === 'system' ? 'unspecified' : themePreference);
  }, [hydrated, themePreference]);

  const automaticScheme = systemScheme === 'dark' ? 'dark' : 'light';
  const resolvedScheme = themePreference === 'system' ? automaticScheme : themePreference;

  return (
    <SettingsContext.Provider value={{ settings, hydrated, resolvedScheme, update }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used within a SettingsProvider');
  return context;
}
