import { useState } from 'react';

import { useSettings } from '@/context/settings-context';
import { defaultsOf, taxFormOf, type CountryDefaults, type TaxForm } from '@/core/form';
import { taxQuestions } from '@/core/tax-rules';
import type { Country, Investment } from '@/core/types';
import { validateTaxes, type TaxErrors } from '@/core/validate';
import { InvestmentFields } from './investment-fields';
import { FirstPaymentChips } from './offer-fields';

/**
 * Edits the default advanced options of a country (PRD §5.7). Every valid change is saved at once.
 * Mount it with the country as `key`.
 */
export function CountryDefaultsFields({ country }: { country: Country }) {
  const { settings, update } = useSettings();
  const defaults = defaultsOf(country, settings);
  const [taxes, setTaxes] = useState(() => taxFormOf(country, defaults.taxAnswers));
  const [errors, setErrors] = useState<TaxErrors>({});

  const save = (patch: Partial<CountryDefaults>) =>
    update({
      countryDefaults: { ...settings.countryDefaults, [country]: { ...defaults, ...patch } },
    });

  const saveTaxes = (next: TaxForm, investment: Investment = defaults.investment) => {
    const result = validateTaxes(next, country, investment);
    // The rate of another euro country has no default, so leaving it empty is fine here.
    const isUnanswered = result.errors.customRate === 'required';
    const nextErrors = isUnanswered ? {} : result.errors;
    setTaxes(next);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    // Keeps the answers to questions that this investment doesn't ask.
    const answers = { ...defaults.taxAnswers, ...result.answers };
    if (isUnanswered) delete answers.customRate;
    save({ investment, taxAnswers: answers });
  };

  return (
    <>
      <FirstPaymentChips
        value={defaults.firstPaymentAtPurchase}
        onChange={(firstPaymentAtPurchase) => save({ firstPaymentAtPurchase })}
      />
      <InvestmentFields
        country={country}
        investment={defaults.investment}
        taxes={taxes}
        errors={errors}
        onChangeInvestment={(investment) =>
          taxQuestions(country, investment).length > 0
            ? saveTaxes(taxes, investment)
            : save({ investment })
        }
        onChangeTaxes={(next) => saveTaxes(next)}
      />
    </>
  );
}
