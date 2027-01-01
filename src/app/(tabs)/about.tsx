import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Card } from '@/components/card';
import { DataTable } from '@/components/data-table';
import { DetailRows } from '@/components/detail-rows';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { monthlyRate } from '@/core/calc';
import { effectiveRateOf, evaluateOffer } from '@/core/evaluate';
import { OFFERED_COUNTRIES, TAX_RULES_CHECKED_ON } from '@/core/tax-rules';
import type { Calculation } from '@/core/types';
import { formatCurrency, formatDate, formatPercent } from '@/utils/format';
import {
  amortizationTable,
  breakEvenText,
  figureRows,
  offerHeadline,
  offerRows,
  rateRow,
  taxLine,
} from '@/utils/report';

/** Reference case 2 of the PRD: a typical purchase with the default options. */
const EXAMPLE: Calculation = {
  calculatedOn: TAX_RULES_CHECKED_ON,
  currency: 'BRL',
  country: 'BR',
  yearlyInterestRate: 0.1475,
  investment: 'TAXED',
  taxAnswers: {},
  offers: [
    {
      store: null,
      cashPrice: 1808.04,
      totalInstallment: 1903.2,
      numberOfMonths: 12,
      downPayment: 0,
      firstPaymentAtPurchase: false,
    },
  ],
};
const EXAMPLE_ROWS = 4;

export default function AboutScreen() {
  const { t } = useTranslation();
  const result = evaluateOffer(EXAMPLE);
  const table = amortizationTable(EXAMPLE, result);

  return (
    <Screen>
      <ThemedText>{t('about.description')}</ThemedText>

      <Card>
        <ThemedText type="smallBold">{t('about.methodTitle')}</ThemedText>
        <ThemedText themeColor="textSecondary">{t('about.method')}</ThemedText>
      </Card>

      <ThemedText type="heading" accessibilityRole="header" style={styles.heading}>
        {t('about.exampleTitle')}
      </ThemedText>
      <ThemedText themeColor="textSecondary">{t('about.exampleIntro')}</ThemedText>

      <Card>
        <ThemedText type="smallBold">{t('results.inputs')}</ThemedText>
        <DetailRows
          rows={[
            ...offerRows(EXAMPLE, 0),
            rateRow(EXAMPLE),
            { label: t('results.taxApplied'), value: taxLine(EXAMPLE) },
          ]}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.calculatedTitle')}</ThemedText>
        <DetailRows
          rows={[
            ...figureRows(EXAMPLE, result),
            {
              label: t('about.implicitMonthly'),
              value: formatPercent(monthlyRate(result.implicitYearlyRate ?? 0)),
            },
            {
              label: t('about.currentMonthly'),
              value: formatPercent(monthlyRate(effectiveRateOf(EXAMPLE))),
            },
          ]}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.firstRowsTitle')}</ThemedText>
        <DataTable header={table.header} rows={table.rows.slice(0, EXAMPLE_ROWS)} />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.resultTitle')}</ThemedText>
        <DetailRows
          rows={[
            {
              label: t('results.netAdvantage'),
              value: formatCurrency(result.netAdvantage, EXAMPLE.currency),
            },
            {
              label: t('results.breakEven'),
              value: breakEvenText(result.breakEvenRate, EXAMPLE.country),
            },
            { label: t('about.decision'), value: offerHeadline(result).title },
          ]}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">
          {t(OFFERED_COUNTRIES.length > 1 ? 'about.countriesTitle' : 'about.countryTitle')}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {OFFERED_COUNTRIES.map((code) => t(`countries.${code}`)).join(', ')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('about.taxRulesDate', { date: formatDate(TAX_RULES_CHECKED_ON) })}
        </ThemedText>
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.ratesTitle')}</ThemedText>
        <ThemedText themeColor="textSecondary">{t('about.rates')}</ThemedText>
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('about.limitsTitle')}</ThemedText>
        <ThemedText themeColor="textSecondary">
          {t('common.estimateOnly')} {t('about.limits')}
        </ThemedText>
      </Card>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {t('common.appName')}
        {'\n'}
        {t('common.version', { version: Constants.expoConfig?.version })}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: Spacing.two },
  version: { textAlign: 'center' },
});
