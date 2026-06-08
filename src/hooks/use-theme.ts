/**
 * Returns the active theme color set, honoring the user's manual theme override
 * (Settings) when a SettingsProvider is mounted, and falling back to the system
 * color scheme otherwise.
 *
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useOptionalResolvedScheme } from '@/context/settings-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme() {
  const override = useOptionalResolvedScheme();
  const scheme = useColorScheme();
  const fallback = scheme === 'unspecified' || !scheme ? 'light' : scheme;
  return Colors[override ?? fallback];
}
