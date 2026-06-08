import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { AmortizationRow, CurrencyCode } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber } from '@/utils/format';
import { CURRENCIES } from '@/utils/currencies';
import { ThemedText } from './themed-text';

interface AmortizationTableProps {
  rows: AmortizationRow[];
  currency: CurrencyCode;
}

const COL = {
  month: 56,
  invested: 110,
  coefficient: 80,
  compound: 110,
  payment: 100,
};

export function AmortizationTable({ rows, currency }: AmortizationTableProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = CURRENCIES[currency].locale;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View>
        <View style={[styles.row, styles.headerRow, { borderColor: theme.border }]}>
          <Cell width={COL.month} header text={t('results.colMonth')} />
          <Cell width={COL.invested} header text={t('results.colInvested')} align="right" />
          <Cell width={COL.coefficient} header text={t('results.colCoefficient')} align="right" />
          <Cell width={COL.compound} header text={t('results.colCompound')} align="right" />
          <Cell width={COL.payment} header text={t('results.colPayment')} align="right" />
        </View>
        {rows.map((r) => (
          <View
            key={r.month}
            style={[
              styles.row,
              { borderColor: theme.border },
              r.isNegative && { backgroundColor: theme.dangerBg },
            ]}>
            <Cell width={COL.month} text={String(r.month)} />
            <Cell
              width={COL.invested}
              text={formatNumber(r.totalInvested, locale)}
              align="right"
              danger={r.isNegative}
            />
            <Cell width={COL.coefficient} text={formatNumber(r.coefficient, locale, 6)} align="right" />
            <Cell width={COL.compound} text={formatNumber(r.compoundInterest, locale)} align="right" />
            <Cell width={COL.payment} text={formatNumber(r.payment, locale)} align="right" />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Cell({
  width,
  text,
  header,
  align = 'left',
  danger,
}: {
  width: number;
  text: string;
  header?: boolean;
  align?: 'left' | 'right';
  danger?: boolean;
}) {
  return (
    <View style={[styles.cell, { width }]}>
      <ThemedText
        type={header ? 'smallBold' : 'small'}
        themeColor={danger ? 'danger' : header ? 'textSecondary' : 'text'}
        style={{ textAlign: align }}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: { borderBottomWidth: 1 },
  cell: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
  },
});
