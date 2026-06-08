import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { CalcResult, CurrencyCode } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency, formatPercent } from '@/utils/format';
import { ThemedText } from './themed-text';

interface SummaryCardProps {
  result: CalcResult;
  currency: CurrencyCode;
}

export function SummaryCard({ result, currency }: SummaryCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isInstallments = result.decision === 'INSTALLMENTS';

  const accent = isInstallments ? theme.success : theme.danger;
  const accentBg = isInstallments ? theme.successBg : theme.dangerBg;
  const netColor = result.netAdvantage >= 0 ? theme.success : theme.danger;

  return (
    <View style={[styles.card, { backgroundColor: accentBg, borderColor: accent }]}>
      <View style={[styles.badge, { backgroundColor: accent }]}>
        <ThemedText type="smallBold" style={styles.badgeText}>
          {isInstallments ? t('results.payInstallments') : t('results.payCash')}
        </ThemedText>
      </View>

      <ThemedText type="default" style={{ color: theme.text }}>
        {isInstallments ? t('results.installmentsSubtitle') : t('results.cashSubtitle')}
      </ThemedText>

      <View style={styles.netRow}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.netAdvantage')}
        </ThemedText>
        <ThemedText type="subtitle" style={{ color: netColor }}>
          {formatCurrency(result.netAdvantage, currency)}
        </ThemedText>
      </View>

      <View style={styles.metrics}>
        <Metric
          label={t('results.implicitYearly')}
          value={formatPercent(result.implicitYearlyInterest)}
        />
        <Metric
          label={t('results.extraCost')}
          value={formatCurrency(result.extraCost, currency)}
        />
        <Metric
          label={t('results.monthlyInstallment')}
          value={formatCurrency(result.monthlyInstallment, currency)}
        />
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  badgeText: { color: '#ffffff' },
  netRow: { gap: Spacing.half },
  metrics: { gap: Spacing.two },
  metric: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
