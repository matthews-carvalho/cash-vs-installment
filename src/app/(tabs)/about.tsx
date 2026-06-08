import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AmortizationTable } from '@/components/amortization-table';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { calculate } from '@/core/calc';
import type { CalcInput, CurrencyCode } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency, formatPercent } from '@/utils/format';

// Fixed, realistic Brazilian retail example (PRD §5.6). Implicit yearly = 20%.
const EXAMPLE_INPUT: CalcInput = {
  cashPrice: 2500,
  totalInstallment: 3000,
  numberOfMonths: 12,
  yearlyInterestRate: 0.1475,
};
const EXAMPLE_CURRENCY: CurrencyCode = 'BRL';

export default function AboutScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const result = calculate(EXAMPLE_INPUT);
  const c = (n: number) => formatCurrency(n, EXAMPLE_CURRENCY);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.content}>
      <ThemedText type="default">{t('about.description')}</ThemedText>

      <Card>
        <ThemedText type="smallBold">{t('about.methodologyTitle')}</ThemedText>
        <ThemedText type="default" themeColor="textSecondary">
          {t('about.methodology')}
        </ThemedText>
      </Card>

      <ThemedText type="subtitle" style={styles.sectionTitle}>
        {t('about.exampleTitle')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('about.exampleIntro')}
      </ThemedText>

      <Card>
        <ThemedText type="smallBold">{t('about.inputsTitle')}</ThemedText>
        <Row label={t('input.cashPrice')} value={c(EXAMPLE_INPUT.cashPrice)} />
        <Row label={t('input.totalInstallment')} value={c(EXAMPLE_INPUT.totalInstallment)} />
        <Row label={t('input.numberOfMonths')} value={String(EXAMPLE_INPUT.numberOfMonths)} />
        <Row
          label={t('input.yearlyRate')}
          value={formatPercent(EXAMPLE_INPUT.yearlyInterestRate)}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.intermediatesTitle')}</ThemedText>
        <Row label={t('results.extraCost')} value={c(result.extraCost)} />
        <Row
          label={t('results.implicitYearly')}
          value={formatPercent(result.implicitYearlyInterest)}
        />
        <Row label={t('results.monthlyInstallment')} value={c(result.monthlyInstallment)} />
        <Row
          label={t('about.implicitMonthlyLabel')}
          value={formatPercent(result.implicitMonthlyInterest)}
        />
        <Row
          label={t('about.investmentMonthlyLabel')}
          value={formatPercent(result.currentMonthlyInterest)}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.firstRowsTitle')}</ThemedText>
        <AmortizationTable rows={result.amortization.slice(0, 4)} currency={EXAMPLE_CURRENCY} />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.resultTitle')}</ThemedText>
        <Row label={t('results.netAdvantage')} value={c(result.netAdvantage)} />
        <Row
          label={t('about.exampleDecision')}
          value={
            result.decision === 'INSTALLMENTS'
              ? t('results.payInstallments')
              : t('results.payCash')
          }
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.disclaimerTitle')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('about.disclaimer')}
        </ThemedText>
      </Card>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {t('common.appName')} · {t('common.version')} {version}
      </ThemedText>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.rowLabel}>
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.rowValue}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  sectionTitle: { fontSize: 24, lineHeight: 30, marginTop: Spacing.two },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  rowLabel: { flex: 1 },
  rowValue: { textAlign: 'right' },
  version: { textAlign: 'center', marginTop: Spacing.three },
});
