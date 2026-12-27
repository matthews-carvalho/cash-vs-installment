import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, View, useWindowDimensions, type ColorValue } from 'react-native';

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
  chevronDown: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
  chevronUp: { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' },
  back: { ios: 'chevron.backward', android: 'arrow_back', web: 'arrow_back' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
} as const;

export type IconName = keyof typeof Icons;

interface AppIconProps {
  name: IconName;
  size?: number;
  color?: ColorValue;
}

/** Decorative: the control around it has the text that screen readers need. */
export function AppIcon({ name, size = 20, color }: AppIconProps) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  // Android draws symbols as text, which would outgrow its box with a larger system text size.
  const textSize = Platform.OS === 'android' ? size / fontScale : size;

  return (
    <View aria-hidden>
      <SymbolView
        name={Icons[name] as SymbolViewProps['name']}
        size={textSize}
        style={{ width: size, height: size }}
        tintColor={color ?? theme.text}
        weight="medium"
      />
    </View>
  );
}
