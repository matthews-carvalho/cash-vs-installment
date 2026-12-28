import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { cents } from '@/core/calc';
import type { OfferResult } from '@/core/evaluate';
import type { Calculation } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency } from '@/utils/format';
import {
  amortizationTable,
  balanceRows,
  breakEvenText,
  figureRows,
  offerHeadline,
  taxLine,
} from '@/utils/report';
import { AppIcon } from './app-icon';
import { DataTable } from './data-table';
import { DetailRows } from './detail-rows';
import { ResultCard } from './result-card';
import { ThemedText } from './themed-text';
import { Collapsible } from './ui/collapsible';

interface OfferResultProps {
  calculation: Calculation;
  result: OfferResult;
}

/** The recommendation and key figures of a single offer (PRD §5.3.1). */
export function OfferResultCard({
  calculation,
  result,
  onChangeTax,
}: OfferResultProps & { onChangeTax?: () => void }) {
  const { t } = useTranslation();
  const { currency, country } = calculation;
  const advantage = cents(result.netAdvantage);

  return (
    <ResultCard decision={result.decision} {...offerHeadline(result)}>
      <View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.netAdvantage')}
        </ThemedText>
        <ThemedText
          type="subtitle"
          themeColor={advantage > 0 ? 'success' : advantage < 0 ? 'danger' : 'text'}
          // Phones shrink an amount that doesn't fit, which browsers can't: they would cut it off.
          numberOfLines={Platform.OS === 'web' ? undefined : 1}
          adjustsFontSizeToFit>
          {formatCurrency(result.netAdvantage, currency)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.netAdvantageHint')}
        </ThemedText>
      </View>
      <View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.breakEven')}
        </ThemedText>
        <ThemedText type="heading">{breakEvenText(result.breakEvenRate, country)}</ThemedText>
        {result.breakEvenRate ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('results.breakEvenHint')}
          </ThemedText>
        ) : null}
      </View>
      <DetailRows rows={figureRows(calculation, result)} />
      <TaxLine calculation={calculation} onPress={onChangeTax} />
    </ResultCard>
  );
}

/** The country, investment and tax applied. Tapping it leads to the options that change them. */
export function TaxLine({
  calculation,
  onPress,
}: {
  calculation: Calculation;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('results.changeTax') : undefined}
      style={({ pressed }) => [styles.taxLine, pressed && styles.pressed]}>
      <View style={styles.taxText}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.taxApplied')}
        </ThemedText>
        <ThemedText
          type="smallBold"
          themeColor={onPress ? 'primary' : 'text'}
          style={onPress && styles.link}>
          {taxLine(calculation)}
        </ThemedText>
      </View>
      {onPress ? <AppIcon name="edit" color={theme.primary} /> : null}
    </Pressable>
  );
}

/** The table is only built when the user opens the section, because it can have 360 rows. */
export function AmortizationSection(props: OfferResultProps) {
  const { t } = useTranslation();

  return (
    <Collapsible title={t('results.amortization')}>
      <Amortization {...props} />
    </Collapsible>
  );
}

function Amortization({ calculation, result }: OfferResultProps) {
  const { t } = useTranslation();

  return (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {t('results.valuesIn', { currency: calculation.currency })}
      </ThemedText>
      <DataTable {...amortizationTable(calculation, result)} />
      <DetailRows rows={balanceRows(calculation, result)} />
    </>
  );
}

const styles = StyleSheet.create({
  taxLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  taxText: { flex: 1 },
  link: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
