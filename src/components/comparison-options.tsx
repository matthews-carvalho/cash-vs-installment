import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { ComparisonResult } from '@/core/evaluate';
import type { Calculation } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { offerName, offerOptions } from '@/utils/report';
import { AppIcon } from './app-icon';
import { Card } from './card';
import { ThemedText } from './themed-text';

interface ComparisonOptionsProps {
  calculation: Calculation;
  comparison: ComparisonResult;
  onOpenOffer: (index: number) => void;
}

/** The two ways to pay each offer, with the best of the four highlighted (PRD §5.3.2). */
export function ComparisonOptions({ calculation, comparison, onOpenOffer }: ComparisonOptionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Card>
      <ThemedText type="smallBold">{t('comparison.options')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('comparison.costTodayHint')}
      </ThemedText>
      {calculation.offers.map((offer, index) => {
        const store = offerName(offer, index);
        return (
          <Pressable
            key={index}
            onPress={() => onOpenOffer(index)}
            accessibilityRole="button"
            accessibilityHint={t('comparison.openOffer', { store })}
            style={({ pressed }) => [
              styles.offer,
              { backgroundColor: theme.background, borderColor: theme.control },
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
                  { borderColor: option.isBest ? theme.success : theme.border },
                  option.isBest && { backgroundColor: theme.successBg },
                ]}>
                <View style={styles.way}>
                  <ThemedText type="smallBold" style={styles.name}>
                    {option.way}
                  </ThemedText>
                  {option.isBest ? (
                    <View style={styles.best}>
                      <AppIcon name="check" size={16} color={theme.success} />
                      <ThemedText type="smallBold" themeColor="success">
                        {t('comparison.best')}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
                <View style={styles.values}>
                  <Value label={t('comparison.totalPaid')} value={option.totalPaid} />
                  <Value label={t('comparison.costToday')} value={option.costToday} strong />
                </View>
              </View>
            ))}
          </Pressable>
        );
      })}
    </Card>
  );
}

function Value({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.value}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type={strong ? 'smallBold' : 'small'}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  offer: { borderWidth: 1, borderRadius: 14, padding: Spacing.three, gap: Spacing.two },
  pressed: { opacity: 0.8 },
  store: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  // Without the minimum, a long word pushes the row out of a narrow browser window.
  name: { flex: 1, minWidth: 0 },
  option: { borderWidth: 1, borderRadius: 12, padding: Spacing.two, gap: Spacing.one },
  way: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  best: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  values: { flexDirection: 'row', gap: Spacing.two },
  value: { flex: 1 },
});
