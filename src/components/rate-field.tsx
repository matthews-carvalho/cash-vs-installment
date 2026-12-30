import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { rateText, type CalcForm } from '@/core/form';
import type { Reference } from '@/core/reference-rates';
import { formatDate, formatNumber, formatPercent } from '@/utils/format';
import { parseDecimal } from '@/utils/parse';
import { Button } from './button';
import { NumericField } from './numeric-field';
import { ThemedText } from './themed-text';

interface RateFieldProps {
  form: CalcForm;
  reference: Reference | null;
  error?: string;
  /** `null` goes back to the reference rate. */
  onChange: (yearlyRate: string | null) => void;
}

/**
 * The yearly return of the investment. The app fills it in with the reference rate and says where
 * that comes from. The user can type another, and go back to it (PRD §5.1.6).
 */
export function RateField({ form, reference, error, onChange }: RateFieldProps) {
  const { t } = useTranslation();
  const value = rateText(form, reference);
  const typical = reference?.isTypical ? reference : null;
  const isTypicalRate = typical !== null && parseDecimal(value) === typical.percent;

  return (
    <View style={{ gap: Spacing.one }}>
      <NumericField
        label={t('input.yearlyRate')}
        value={value}
        onChangeText={onChange}
        suffix="%"
        placeholder={formatNumber(0)}
        // A rate the user didn't type gives way to the first digit.
        selectTextOnFocus={form.yearlyRate === null}
        hint={
          isTypicalRate
            ? t(`input.reference.${typical.code}`, { date: formatDate(typical.date) })
            : reference
              ? undefined
              : t(`input.rateHints.${form.currency}`)
        }
        error={error}
      />
      {typical && !isTypicalRate ? (
        <Button
          title={t(`input.useReference.${typical.code}`, {
            rate: formatPercent(typical.percent / 100),
          })}
          variant="ghost"
          onPress={() => onChange(null)}
        />
      ) : null}
      {reference && !typical ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('input.belowReference', {
            rate: formatPercent(reference.percent / 100),
            date: formatDate(reference.date),
          })}
        </ThemedText>
      ) : null}
    </View>
  );
}
