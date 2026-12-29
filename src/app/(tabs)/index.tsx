import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { InvestmentFields } from '@/components/investment-fields';
import { NumericField } from '@/components/numeric-field';
import { OfferFields, PaymentFields } from '@/components/offer-fields';
import { OptionChips } from '@/components/option-chips';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Collapsible } from '@/components/ui/collapsible';
import { Spacing } from '@/constants/theme';
import { useCalculator } from '@/context/calculator-context';
import { useSettings } from '@/context/settings-context';
import {
  addOffer,
  changeCountry,
  changeCurrency,
  changeOffer,
  removeOffer,
  type CalcForm,
  type OfferForm,
} from '@/core/form';
import { EURO_COUNTRIES, countryOf } from '@/core/tax-rules';
import { hasErrors, type Section } from '@/core/validate';
import { currencyChoices } from '@/utils/currencies';
import { currencySymbol, formatCurrency, formatNumber } from '@/utils/format';
import { parseDecimal } from '@/utils/parse';

export default function InputScreen() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { form, setForm, errors, isOpen, toggle, calculate, reset } = useCalculator();
  const { currency, country, offers } = form;
  const comparing = offers.length === 2;
  const currencies = currencyChoices([currency]);

  /** Fixes one field, so the errors of the others stay. */
  const change = (patch: Partial<CalcForm>) => setForm({ ...form, ...patch }, { keepErrors: true });
  const changeOfferAt = (index: number) => (patch: Partial<OfferForm>) =>
    setForm(changeOffer(form, index, patch), { keepErrors: true });
  const paymentSummary = (offer: OfferForm) => {
    const downPayment = parseDecimal(offer.downPayment);
    return [
      downPayment
        ? t('input.downPaymentOf', { amount: formatCurrency(downPayment, currency) })
        : t('input.noDownPayment'),
      t(`input.firstPaymentSummary.${offer.firstPaymentAtPurchase ? 'atPurchase' : 'in30Days'}`),
    ].join(', ');
  };
  const investmentSummary = country
    ? t(`investments.${country}.${form.investment}`)
    : t('input.chooseCountryFirst');

  const investmentFields = country ? (
    <InvestmentFields
      country={country}
      investment={form.investment}
      taxes={form.taxes}
      errors={errors.taxes}
      onChangeInvestment={(investment) => change({ investment })}
      onChangeTaxes={(taxes) => change({ taxes })}
    />
  ) : (
    <ThemedText type="small" themeColor="textSecondary">
      {t('input.chooseCountryFirst')}
    </ThemedText>
  );

  return (
    <Screen>
      <ThemedText themeColor="textSecondary">{t('input.subtitle')}</ThemedText>

      {currencies.length > 1 ? (
        <OptionChips
          label={t('input.currency')}
          value={currency}
          onChange={(next) => setForm(changeCurrency(form, next, settings))}
          options={currencies.map((code) => {
            const symbol = currencySymbol(code);
            return { value: code, label: symbol === code ? code : `${symbol} ${code}` };
          })}
          hint={t('input.currencyHint')}
        />
      ) : null}
      {countryOf(currency) === null ? (
        <OptionChips
          label={t('input.country')}
          value={country}
          onChange={(next) =>
            setForm(changeCountry(form, next, settings), { keepErrors: country === null })
          }
          options={EURO_COUNTRIES.map((code) => ({ value: code, label: t(`countries.${code}`) }))}
          hint={t('input.countryHint')}
          error={errors.country && t(`input.errors.${errors.country}`)}
        />
      ) : null}

      {offers.map((offer, index) => {
        const fields = {
          offer,
          currency,
          onChange: changeOfferAt(index),
          errors: errors.offers[index],
        };
        const section: Section = index === 0 ? 'offer0' : 'offer1';
        if (!comparing) return <OfferFields key={index} {...fields} />;
        return (
          <Card key={index}>
            <ThemedText type="heading" accessibilityRole="header">
              {t('input.offer', { letter: 'AB'[index] })}
            </ThemedText>
            <TextField
              label={t('input.store')}
              value={offer.store}
              onChangeText={(store) => fields.onChange({ store })}
              hint={t('input.storeHint')}
              maxLength={40}
            />
            <OfferFields {...fields} />
            <Collapsible
              title={t('input.paymentOptions')}
              summary={paymentSummary(offer)}
              open={isOpen(section)}
              onToggle={() => toggle(section)}>
              <PaymentFields {...fields} />
            </Collapsible>
            {index === 1 ? (
              <Button
                title={t('input.removeOffer')}
                icon="trash"
                variant="ghost"
                onPress={() => setForm(removeOffer(form))}
              />
            ) : null}
          </Card>
        );
      })}

      <NumericField
        label={t('input.yearlyRate')}
        value={form.yearlyRate}
        onChangeText={(yearlyRate) => change({ yearlyRate })}
        suffix="%"
        placeholder={formatNumber(0)}
        hint={t(`input.rateHints.${currency}`)}
        error={errors.yearlyRate && t(`input.errors.${errors.yearlyRate}`)}
      />

      <Collapsible
        title={t(comparing ? 'input.investment' : 'input.advanced')}
        summary={
          comparing ? investmentSummary : `${paymentSummary(offers[0])}, ${investmentSummary}`
        }
        open={isOpen('advanced')}
        onToggle={() => toggle('advanced')}>
        {comparing ? null : (
          <PaymentFields
            offer={offers[0]}
            currency={currency}
            onChange={changeOfferAt(0)}
            errors={errors.offers[0]}
          />
        )}
        {investmentFields}
      </Collapsible>

      <View style={{ gap: Spacing.two }}>
        {comparing ? null : (
          <Button
            title={t('input.compare')}
            icon="add"
            variant="secondary"
            onPress={() => setForm(addOffer(form))}
          />
        )}
        <Button
          title={t('common.calculate')}
          icon="calculator"
          onPress={() => {
            if (calculate()) router.push('/results');
          }}
        />
        {/* The fields in question may be above, out of sight. */}
        <View accessibilityLiveRegion="polite">
          {hasErrors(errors) ? (
            <ThemedText type="smallBold" themeColor="danger" style={{ textAlign: 'center' }}>
              {t('input.checkFields')}
            </ThemedText>
          ) : null}
        </View>
        <Button title={t('common.reset')} variant="ghost" onPress={reset} />
      </View>
    </Screen>
  );
}
