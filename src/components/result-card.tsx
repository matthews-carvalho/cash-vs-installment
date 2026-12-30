import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Decision } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

interface ResultCardProps extends PropsWithChildren {
  /** Each recommendation has its own color. */
  decision: Decision;
  title: string;
  /** Shown larger, below the title. */
  detail?: string;
  subtitle: string;
}

/** The recommendation at the top of the results, with its key figures. */
export function ResultCard({ decision, title, detail, subtitle, children }: ResultCardProps) {
  const theme = useTheme();
  const isInstallments = decision === 'INSTALLMENTS';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isInstallments ? theme.successBg : theme.dangerBg,
          borderColor: isInstallments ? theme.success : theme.danger,
        },
      ]}>
      <View
        style={[
          styles.badge,
          { backgroundColor: isInstallments ? theme.success : theme.danger },
        ]}>
        <ThemedText
          type="smallBold"
          themeColor={isInstallments ? 'onSuccess' : 'onDanger'}
          accessibilityRole="header">
          {title}
        </ThemedText>
      </View>
      {detail ? <ThemedText type="heading">{detail}</ThemedText> : null}
      <ThemedText>{subtitle}</ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: Spacing.four, gap: Spacing.three },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
});
