import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View, type TextInput } from 'react-native';

import { Spacing } from '@/constants/theme';
import { rateText, type CalcForm } from '@/core/form';
import type { Reference } from '@/core/reference-rates';
import { amountText, formatDate, formatNumber, formatPercent } from '@/utils/format';
import { parseDecimal } from '@/utils/parse';
import { Button } from './button';
import { NumericField } from './numeric-field';
import { ThemedText } from './themed-text';

interface RateFieldProps {
  form: CalcForm;
  reference: Reference | null;
  error?: string;
  /** An empty rate means the reference rate. */
  onChange: (yearlyRate: string) => void;
}

/**
 * The yearly return of the investment. The app fills it in with the reference rate and says where
 * that comes from. The user can type another, and go back to it (PRD §5.1.6).
 */
export function RateField({ form, reference, error, onChange }: RateFieldProps) {
  const { t } = useTranslation();
  const field = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(false);
  const rate = rateText(form, reference);
  const typical = reference?.isTypical ? reference : null;
  const isTypicalRate = typical !== null && parseDecimal(rate) === typical.percent;

  // Android keeps the focus on a field when the user closes the keyboard. Without anything typed,
  // it would go on showing an example instead of the rate.
  const isWaiting = isFocused && form.yearlyRate === '';
  useEffect(() => {
    if (!isWaiting) return;
    const subscription = Keyboard.addListener('keyboardDidHide', () => field.current?.blur());
    return () => subscription.remove();
  }, [isWaiting]);

  return (
    <View style={{ gap: Spacing.one }}>
      <NumericField
        ref={field}
        label={t('input.yearlyRate')}
        // The reference rate gives way to what the user types. `selectTextOnFocus` isn't an option:
        // it selects a moment too late, and the second digit can then replace the first one.
        value={isFocused ? form.yearlyRate : rate}
        placeholder={typical ? amountText(typical.percent) : formatNumber(0)}
        onChangeText={onChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        suffix="%"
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
          onPress={() => {
            Keyboard.dismiss();
            onChange('');
          }}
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
