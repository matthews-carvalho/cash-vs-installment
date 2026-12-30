import { NavigationBar } from 'expo-navigation-bar';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { IconButton } from '@/components/icon-button';
import { withPageTitle } from '@/components/page-title';
import { CalculatorProvider } from '@/context/calculator-context';
import { SettingsProvider, useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import '@/i18n';

/** Opening another screen directly, e.g. by reloading the page, still leaves the tabs below it. */
export const unstable_settings = { anchor: '(tabs)' };

function BackButton() {
  const { t } = useTranslation();
  return <IconButton name="back" label={t('common.back')} onPress={() => router.back()} />;
}

function RootNavigator() {
  const { t } = useTranslation();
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
      {/* Without these, Android's bars follow the phone's theme instead of the app's. */}
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationBar style={isDark ? 'light' : 'dark'} />
      <Stack screenLayout={withPageTitle} screenOptions={{ headerShadowVisible: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="results"
          options={{
            headerBackTitle: t('common.back'),
            // The default one on the web is small, and its label is in English.
            headerLeft: Platform.OS === 'web' ? BackButton : undefined,
          }}
        />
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
