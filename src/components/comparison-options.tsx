import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { ComparisonResult } from '@/core/evaluate';
import type { Calculation } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { offerName, offerOptions } from '@/utils/report';
import { AppIcon } from './app-icon';
import { DetailRows } from './detail-rows';
import { ThemedText } from './themed-text';

interface ComparisonOptionsProps {
  calculation: Calculation;
  comparison: ComparisonResult;
  onOpenOffer: (index: number) => void;
}

/** The two ways to pay each offer, from the cheapest offer to the most expensive (PRD §5.3.2). */
export function ComparisonOptions({ calculation, comparison, onOpenOffer }: ComparisonOptionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <>
      <View>
        <ThemedText type="smallBold" accessibilityRole="header">
          {t('comparison.options')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('comparison.costTodayHint')}
        </ThemedText>
      </View>
      {comparison.ranking.map((index) => {
        const store = offerName(calculation, index);
        return (
          <Pressable
            key={index}
            onPress={() => onOpenOffer(index)}
            accessibilityRole="button"
            accessibilityHint={t('comparison.openOffer', { store })}
            style={({ pressed }) => [
              styles.offer,
              { backgroundColor: theme.backgroundElement, borderColor: theme.control },
              pressed && styles.pressed,
            ]}>
            <View style={styles.store}>
              <ThemedText type="smallBold" style={styles.name}>
                {store}
              </ThemedText>
              <AppIcon name="chevronRight" />
            </View>
            {offerOptions(calculation, comparison, index).map((option) => (
              <View
                key={option.way}
                style={[
                  styles.option,
                  option.isBest
                    ? { backgroundColor: theme.successBg, borderColor: theme.success }
                    : { backgroundColor: theme.background, borderColor: theme.border },
                ]}>
                <View style={styles.way}>
                  <ThemedText type="smallBold" style={styles.wayName}>
                    {option.way}
                  </ThemedText>
                  {option.isBest ? (
                    <View style={styles.best}>
                      <AppIcon name="check" size={16} color={theme.success} />
                      <ThemedText type="smallBold" themeColor="success" style={styles.bestText}>
                        {t('comparison.best')}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
                <DetailRows
                  rows={[
                    ...(option.firstPayment
                      ? [{ label: t('input.firstPayment'), value: option.firstPayment }]
                      : []),
                    { label: t('comparison.totalPaid'), value: option.totalPaid },
                    { label: t('comparison.costToday'), value: option.costToday },
                  ]}
                />
              </View>
            ))}
          </Pressable>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  offer: { borderWidth: 1, borderRadius: 16, padding: Spacing.three, gap: Spacing.two },
  pressed: { opacity: 0.8 },
  store: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // Without the minimum, a long word pushes the row out of a narrow browser window.
  name: { flex: 1, minWidth: 0 },
  option: { borderWidth: 1, borderRadius: 12, padding: Spacing.two, gap: Spacing.one },
  way: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  // Starts from the width of its text, so that a long one moves the best option's mark below it.
  wayName: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  best: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  bestText: { flexShrink: 1 },
});
