import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { InvestmentFields } from '@/components/investment-fields';
import { NumericField } from '@/components/numeric-field';
import { OfferCard } from '@/components/offer-card';
import { OfferFields, PaymentFields, paymentSummary } from '@/components/offer-fields';
import { OptionChips } from '@/components/option-chips';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Collapsible } from '@/components/ui/collapsible';
import { Spacing } from '@/constants/theme';
import { useCalculator } from '@/context/calculator-context';
import { useSettings } from '@/context/settings-context';
import {
  addOffer,
  changeCountry,
  changeCurrency,
  type CalcForm,
  type OfferForm,
} from '@/core/form';
import { EURO_COUNTRIES, countryOf } from '@/core/tax-rules';
import { hasErrors, offersWithErrors } from '@/core/validate';
import { currencyChoices } from '@/utils/currencies';
import { currencySymbol, formatNumber } from '@/utils/format';
import { listOf, offerTitle } from '@/utils/report';

export default function InputScreen() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { form, setForm, errors, changeOffer, removeOffer, isOpen, toggle, calculate, reset } =
    useCalculator();
  const { currency, country, offers } = form;
  const comparing = offers.length > 1;
  const wrongOffers = comparing ? offersWithErrors(errors) : [];
  const currencies = currencyChoices([currency]);

  /** Fixes one field, so the errors of the others stay. */
  const change = (patch: Partial<CalcForm>) => setForm({ ...form, ...patch }, { keepErrors: true });
  const singleOffer = {
    offer: offers[0],
    currency,
    errors: errors.offers[0],
    onChange: (patch: Partial<OfferForm>) => changeOffer(0, patch),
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

      {comparing ? (
        <>
          {offers.map((offer, index) => (
            <OfferCard
              key={index}
              index={index}
              offer={offer}
              currency={currency}
              // Errors are new objects on every key. Cards without any must not be drawn again.
              errors={wrongOffers.includes(index) ? errors.offers[index] : undefined}
              isOpen={isOpen(index)}
              onChange={changeOffer}
              onToggle={toggle}
              onRemove={removeOffer}
            />
          ))}
          {/* Here the new offer appears where the button was. */}
          <Button
            title={t('input.addOffer')}
            icon="add"
            variant="secondary"
            onPress={() => setForm(addOffer(form))}
          />
        </>
      ) : (
        <OfferFields {...singleOffer} />
      )}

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
          comparing
            ? investmentSummary
            : `${paymentSummary(offers[0], currency)}, ${investmentSummary}`
        }
        open={isOpen('advanced')}
        onToggle={() => toggle('advanced')}>
        {comparing ? null : <PaymentFields {...singleOffer} />}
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
              {wrongOffers.length > 0
                ? t('input.checkFieldsOf', { offers: listOf(wrongOffers.map(offerTitle)) })
                : t('input.checkFields')}
            </ThemedText>
          ) : null}
        </View>
        <Button title={t('common.reset')} variant="ghost" onPress={reset} />
      </View>
    </Screen>
  );
}
