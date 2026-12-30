import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AppIcon } from './app-icon';
import { ThemedText } from './themed-text';

interface NoticeProps {
  text: string;
  /** "info" is calm. "warning" stands out. */
  tone?: 'info' | 'warning';
}

export function Notice({ text, tone = 'info' }: NoticeProps) {
  const theme = useTheme();
  const isWarning = tone === 'warning';
  const color = isWarning ? 'warning' : 'text';

  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: isWarning ? theme.warningBg : theme.backgroundElement },
      ]}>
      <AppIcon name={isWarning ? 'warning' : 'about'} color={theme[color]} />
      <ThemedText type="small" themeColor={color} style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: Spacing.two,
    borderRadius: 14,
    padding: Spacing.three,
  },
  text: { flex: 1 },
});
