import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { CalculatorProvider } from '@/context/calculator-context';
import { SettingsProvider, useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import '@/i18n';

/** Opening another screen directly, e.g. by reloading the page, still leaves the tabs below it. */
export const unstable_settings = { anchor: '(tabs)' };

function RootNavigator() {
  const { hydrated, resolvedScheme } = useSettings();
  const theme = useTheme();
  const isDark = resolvedScheme === 'dark';
  const base = isDark ? DarkTheme : DefaultTheme;

  // The splash screen stays until the stored theme is known. The web page is already rendered.
  if (!hydrated && Platform.OS !== 'web') return null;

  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: theme.primary,
          background: theme.background,
          card: theme.background,
          text: theme.text,
          border: theme.border,
        },
      }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShadowVisible: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="results" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SettingsProvider>
        <CalculatorProvider>
          <RootNavigator />
        </CalculatorProvider>
      </SettingsProvider>
    </GestureHandlerRootView>
  );
}
