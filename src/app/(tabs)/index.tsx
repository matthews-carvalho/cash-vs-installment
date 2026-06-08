import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { NumericField } from '@/components/numeric-field';
import { OptionChips } from '@/components/option-chips';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import type { CurrencyCode } from '@/core/types';
import { FieldErrors, RawForm, validateForm } from '@/core/validate';
import { useTheme } from '@/hooks/use-theme';
import { CURRENCIES, CURRENCY_CODES } from '@/utils/currencies';

const EMPTY_FORM: RawForm = {
  cashPrice: '',
  totalInstallment: '',
  numberOfMonths: '',
  yearlyRate: '',
};

export default function InputScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings, hydrated } = useSettings();
  const params = useLocalSearchParams<{
    cash?: string;
    total?: string;
    months?: string;
    rate?: string;
    currency?: string;
    prefill?: string;
  }>();

  const [form, setForm] = useState<RawForm>(EMPTY_FORM);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.defaultCurrency);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Apply the persisted default currency once settings are hydrated.
  useEffect(() => {
    if (hydrated) setCurrency(settings.defaultCurrency);
  }, [hydrated, settings.defaultCurrency]);

  // Prefill when loaded from a saved calculation ("Edit values" in history).
  useEffect(() => {
    if (!params.prefill) return;
    setForm({
      cashPrice: params.cash ?? '',
      totalInstallment: params.total ?? '',
      numberOfMonths: params.months ?? '',
      yearlyRate: params.rate ? String(Number(params.rate) * 100) : '',
    });
    if (params.currency && CURRENCY_CODES.includes(params.currency as CurrencyCode)) {
      setCurrency(params.currency as CurrencyCode);
    }
    setErrors({});
  }, [params.prefill]);

  const update = (field: keyof RawForm) => (text: string) => {
    setForm((prev) => ({ ...prev, [field]: text }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const onCalculate = () => {
    const { input, errors: validationErrors } = validateForm(form);
    if (!input) {
      setErrors(validationErrors);
      return;
    }
    router.push({
      pathname: '/results',
      params: {
        cash: String(input.cashPrice),
        total: String(input.totalInstallment),
        months: String(input.numberOfMonths),
        rate: String(input.yearlyInterestRate),
        currency,
      },
    });
  };

  const onReset = () => {
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const symbol = CURRENCIES[currency].symbol;
  const errorText = (field: keyof RawForm) =>
    errors[field] ? t(`input.errors.${errors[field]}`) : undefined;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <ThemedText type="default" themeColor="textSecondary" style={styles.subtitle}>
          {t('input.subtitle')}
        </ThemedText>

        <OptionChips
          label={t('input.currency')}
          options={CURRENCY_CODES.map((c) => ({ value: c, label: `${CURRENCIES[c].symbol} ${c}` }))}
          value={currency}
          onChange={setCurrency}
        />

        <NumericField
          label={t('input.cashPrice')}
          value={form.cashPrice}
          onChangeText={update('cashPrice')}
          prefix={symbol}
          placeholder="0,00"
          error={errorText('cashPrice')}
        />
        <NumericField
          label={t('input.totalInstallment')}
          value={form.totalInstallment}
          onChangeText={update('totalInstallment')}
          prefix={symbol}
          placeholder="0,00"
          error={errorText('totalInstallment')}
        />
        <NumericField
          label={t('input.numberOfMonths')}
          value={form.numberOfMonths}
          onChangeText={update('numberOfMonths')}
          keyboardType="number-pad"
          placeholder="12"
          error={errorText('numberOfMonths')}
        />
        <NumericField
          label={t('input.yearlyRate')}
          value={form.yearlyRate}
          onChangeText={update('yearlyRate')}
          suffix="%"
          placeholder="14,75"
          hint={t('input.yearlyRateHint')}
          error={errorText('yearlyRate')}
        />

        <View style={styles.actions}>
          <Button title={t('common.calculate')} icon="calculator" onPress={onCalculate} />
          <Button title={t('common.reset')} variant="ghost" onPress={onReset} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  subtitle: { marginBottom: Spacing.one },
  actions: { gap: Spacing.two, marginTop: Spacing.two },
});
