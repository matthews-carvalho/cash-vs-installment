import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Cross-platform SF Symbol / Material Symbol names used across the app. */
export const Icons = {
  calculator: { ios: 'function', android: 'calculate', web: 'calculate' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  about: { ios: 'info.circle', android: 'info', web: 'info' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  export: { ios: 'doc.richtext', android: 'picture_as_pdf', web: 'picture_as_pdf' },
  save: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
} as const;

type IconName = keyof typeof Icons;

interface AppIconProps {
  name: IconName;
  size?: number;
  color?: ColorValue;
}

export function AppIcon({ name, size = 20, color }: AppIconProps) {
  const theme = useTheme();
  return (
    <SymbolView
      name={Icons[name] as SymbolViewProps['name']}
      size={size}
      tintColor={color ?? theme.text}
      weight="medium"
    />
  );
}
