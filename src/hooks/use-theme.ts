import { Colors } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';

/** The active colors, honoring the theme chosen in Settings. */
export function useTheme() {
  return Colors[useSettings().resolvedScheme];
}
