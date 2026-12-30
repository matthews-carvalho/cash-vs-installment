import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { OfferForm } from '@/core/form';
import type { CurrencyCode } from '@/core/types';
import { isTotalBelowCash, type FormErrors } from '@/core/validate';
import i18n from '@/i18n';
import { currencySymbol, formatCurrency, formatNumber } from '@/utils/format';
import { parseDecimal } from '@/utils/parse';
import { NumericField } from './numeric-field';
import { Notice } from './notice';
import { OptionChips } from './option-chips';

interface OfferFieldsProps {
  offer: OfferForm;
  onChange: (patch: Partial<OfferForm>) => void;
  currency: CurrencyCode;
  errors?: FormErrors['offers'][number];
}

/** The prices and the number of installments of an offer. */
export function OfferFields({ offer, onChange, currency, errors = {} }: OfferFieldsProps) {
  const { t } = useTranslation();
  const [typingTotal, setTypingTotal] = useState(false);
  const symbol = currencySymbol(currency);
  const errorText = (field: keyof OfferForm) =>
    errors[field] && t(`input.errors.${errors[field]}`);

  return (
    <>
      <NumericField
        label={t('input.cashPrice')}
        value={offer.cashPrice}
        onChangeText={(cashPrice) => onChange({ cashPrice })}
        prefix={symbol}
        placeholder={formatNumber(0)}
        hint={currency === 'USD' ? t('input.salesTaxHint') : undefined}
        error={errorText('cashPrice')}
      />
      <View>
        <NumericField
          label={t('input.totalInstallment')}
          value={offer.totalInstallment}
          onChangeText={(totalInstallment) => onChange({ totalInstallment })}
          prefix={symbol}
          placeholder={formatNumber(0)}
          hint={t('input.totalInstallmentHint')}
          error={errorText('totalInstallment')}
          onFocus={() => setTypingTotal(true)}
          onBlur={() => setTypingTotal(false)}
        />
        <View accessibilityLiveRegion="polite">
          {/* Not while typing, because the first digits are always below the cash price. */}
          {isTotalBelowCash(offer) && !typingTotal ? (
            <View style={{ marginTop: Spacing.two }}>
              <Notice text={t('input.totalBelowCash')} tone="warning" />
            </View>
          ) : null}
        </View>
      </View>
      <NumericField
        label={t('input.numberOfMonths')}
        value={offer.numberOfMonths}
        onChangeText={(numberOfMonths) => onChange({ numberOfMonths })}
        keyboardType="number-pad"
        placeholder="12"
        hint={t('input.numberOfMonthsHint')}
        error={errorText('numberOfMonths')}
      />
    </>
  );
}

/** The advanced options that belong to an offer: down payment and first-payment timing. */
export function PaymentFields({ offer, onChange, currency, errors = {} }: OfferFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <NumericField
        label={t('input.downPayment')}
        value={offer.downPayment}
        onChangeText={(downPayment) => onChange({ downPayment })}
        prefix={currencySymbol(currency)}
        placeholder={formatNumber(0)}
        hint={t('input.downPaymentHint')}
        error={errors.downPayment && t(`input.errors.${errors.downPayment}`)}
      />
      <FirstPaymentChips
        value={offer.firstPaymentAtPurchase}
        onChange={(firstPaymentAtPurchase) => onChange({ firstPaymentAtPurchase })}
      />
    </>
  );
}

/** What PaymentFields holds, to show while it is closed. */
export function paymentSummary(offer: OfferForm, currency: CurrencyCode): string {
  const downPayment = parseDecimal(offer.downPayment);
  return [
    downPayment
      ? i18n.t('input.downPaymentOf', { amount: formatCurrency(downPayment, currency) })
      : i18n.t('input.noDownPayment'),
    i18n.t(`input.firstPaymentSummary.${offer.firstPaymentAtPurchase ? 'atPurchase' : 'in30Days'}`),
  ].join(', ');
}

export function FirstPaymentChips({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (atPurchase: boolean) => void;
}) {
  const { t } = useTranslation();

  return (
    <OptionChips
      label={t('input.firstPayment')}
      value={value ? 'atPurchase' : 'in30Days'}
      onChange={(timing) => onChange(timing === 'atPurchase')}
      options={[
        { value: 'atPurchase', label: t('input.firstPaymentAtPurchase') },
        { value: 'in30Days', label: t('input.firstPaymentIn30Days') },
      ]}
    />
  );
}
