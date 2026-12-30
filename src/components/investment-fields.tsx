import { useTranslation } from 'react-i18next';

import { changeIncomeBand, type TaxForm } from '@/core/form';
import {
  COUNTRIES,
  DE_CHURCH_TAX_RATES,
  US_FEDERAL_RATES,
  investmentsOf,
  taxQuestions,
} from '@/core/tax-rules';
import type { Country, IncomeBand, Investment, TaxQuestion } from '@/core/types';
import type { TaxErrors } from '@/core/validate';
import { currencySymbol, formatTaxRate } from '@/utils/format';
import { NumericField } from './numeric-field';
import { OptionChips } from './option-chips';

const INCOME_BANDS: IncomeBand[] = ['BASIC', 'HIGHER', 'ADDITIONAL'];

interface InvestmentFieldsProps {
  country: Country;
  investment: Investment;
  taxes: TaxForm;
  errors: TaxErrors;
  onChangeInvestment: (investment: Investment) => void;
  onChangeTaxes: (taxes: TaxForm) => void;
}

/** The investment options and tax questions of a country (PRD §5.1.2). */
export function InvestmentFields({
  country,
  investment,
  taxes,
  errors,
  onChangeInvestment,
  onChangeTaxes,
}: InvestmentFieldsProps) {
  const { t, i18n } = useTranslation();
  const hintKey = `investmentHints.${country}.${investment}`;
  const errorText = (question: TaxQuestion) =>
    errors[question] && t(`input.errors.${errors[question]}`);
  const change = (patch: Partial<TaxForm>) => onChangeTaxes({ ...taxes, ...patch });

  const fields: Record<TaxQuestion, () => React.ReactNode> = {
    federalRate: () => (
      <OptionChips
        key="federalRate"
        label={t('input.federalRate')}
        value={taxes.federalRate}
        onChange={(federalRate) => change({ federalRate })}
        options={US_FEDERAL_RATES.map((rate) => ({ value: rate, label: formatTaxRate(rate) }))}
      />
    ),
    stateRate: () => (
      <NumericField
        key="stateRate"
        label={t('input.stateRate')}
        value={taxes.stateRate}
        onChangeText={(stateRate) => change({ stateRate })}
        suffix="%"
        placeholder="0"
        error={errorText('stateRate')}
      />
    ),
    incomeBand: () => (
      <OptionChips
        key="incomeBand"
        label={t('input.incomeBand')}
        value={taxes.incomeBand}
        onChange={(incomeBand) => onChangeTaxes(changeIncomeBand(taxes, incomeBand))}
        options={INCOME_BANDS.map((band) => ({ value: band, label: t(`input.incomeBands.${band}`) }))}
      />
    ),
    churchTax: () => (
      <OptionChips
        key="churchTax"
        label={t('input.churchTax')}
        value={taxes.churchTax}
        onChange={(churchTax) => change({ churchTax })}
        options={DE_CHURCH_TAX_RATES.map((rate) => ({
          value: rate,
          label: rate === 0 ? t('input.noChurchTax') : formatTaxRate(rate),
        }))}
      />
    ),
    allowanceLeft: () => (
      <NumericField
        key="allowanceLeft"
        label={t(`input.allowanceLeft.${country}`)}
        value={taxes.allowanceLeft}
        onChangeText={(allowanceLeft) => change({ allowanceLeft })}
        prefix={currencySymbol(COUNTRIES[country].currency)}
        placeholder="0"
        hint={t('input.allowanceHint')}
        error={errorText('allowanceLeft')}
      />
    ),
    customRate: () => (
      <NumericField
        key="customRate"
        label={t('input.customRate')}
        value={taxes.customRate}
        onChangeText={(customRate) => change({ customRate })}
        suffix="%"
        placeholder="0"
        hint={t('input.customRateHint')}
        error={errorText('customRate')}
      />
    ),
  };

  return (
    <>
      <OptionChips
        label={t('input.investment')}
        value={investment}
        onChange={onChangeInvestment}
        options={investmentsOf(country).map((code) => ({
          value: code,
          label: t(`investments.${country}.${code}`),
        }))}
        hint={i18n.exists(hintKey) ? t(hintKey) : undefined}
      />
      {taxQuestions(country, investment).map((question) => fields[question]())}
    </>
  );
}
