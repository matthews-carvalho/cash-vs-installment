/**
 * The state of the input form (PRD §5.1): what the user typed, before validation. Every function
 * is pure and returns a new form.
 */

import { amountText, percentText } from '@/utils/format';
import type { Reference } from './reference-rates';
import { countryOf, defaultAnswers, investmentsOf } from './tax-rules';
import type {
  Calculation,
  Country,
  CurrencyCode,
  IncomeBand,
  Investment,
  Offer,
  TaxAnswers,
} from './types';

export interface OfferForm {
  store: string;
  cashPrice: string;
  totalInstallment: string;
  numberOfMonths: string;
  downPayment: string;
  firstPaymentAtPurchase: boolean;
}

/** Answers to the tax questions. The typed ones are text, and rates are percentages. */
export interface TaxForm {
  federalRate: number;
  stateRate: string;
  incomeBand: IncomeBand;
  allowanceLeft: string;
  churchTax: number;
  customRate: string;
}

export interface CalcForm {
  currency: CurrencyCode;
  /** `null` while the user hasn't chosen a euro country. */
  country: Country | null;
  /** `null` until the user types one. Meanwhile, it is the reference rate of the investment. */
  yearlyRate: string | null;
  investment: Investment;
  taxes: TaxForm;
  /** One offer, or as many as the user compares. */
  offers: OfferForm[];
}

/** Default advanced options of a country, which the user can change in Settings. */
export interface CountryDefaults {
  investment: Investment;
  firstPaymentAtPurchase: boolean;
  taxAnswers: TaxAnswers;
}

/** The settings that fill in a new form (PRD §5.7). */
export interface FormDefaults {
  defaultCurrency: CurrencyCode;
  /** `null` until the user chooses one. */
  defaultEuroCountry: Country | null;
  countryDefaults: Partial<Record<Country, CountryDefaults>>;
}

export function defaultsOf(country: Country, settings: FormDefaults): CountryDefaults {
  return (
    settings.countryDefaults[country] ?? {
      investment: investmentsOf(country)[0],
      firstPaymentAtPurchase: false,
      taxAnswers: {},
    }
  );
}

export function taxFormOf(country: Country, answers: TaxAnswers): TaxForm {
  const complete = { ...defaultAnswers(country, answers.incomeBand), ...answers };
  return {
    federalRate: complete.federalRate,
    stateRate: percentText(complete.stateRate),
    incomeBand: complete.incomeBand,
    allowanceLeft: amountText(complete.allowanceLeft),
    churchTax: complete.churchTax,
    customRate: answers.customRate === undefined ? '' : percentText(answers.customRate),
  };
}

function emptyOffer(firstPaymentAtPurchase: boolean): OfferForm {
  return {
    store: '',
    cashPrice: '',
    totalInstallment: '',
    numberOfMonths: '',
    downPayment: '',
    firstPaymentAtPurchase,
  };
}

/** A new form. Without a place, it uses the default currency and country. */
export function emptyForm(
  settings: FormDefaults,
  place?: Pick<CalcForm, 'currency' | 'country'>,
): CalcForm {
  const currency = place?.currency ?? settings.defaultCurrency;
  const country = place ? place.country : defaultCountry(currency, settings);
  // Before a euro country is chosen, the values below are placeholders that aren't shown.
  const defaults = defaultsOf(country ?? 'OTHER_EURO', settings);
  return {
    currency,
    country,
    yearlyRate: null,
    investment: defaults.investment,
    taxes: taxFormOf(country ?? 'OTHER_EURO', defaults.taxAnswers),
    offers: [emptyOffer(defaults.firstPaymentAtPurchase)],
  };
}

const defaultCountry = (currency: CurrencyCode, settings: FormDefaults) =>
  countryOf(currency) ?? settings.defaultEuroCountry;

/** True if the user hasn't typed anything yet. */
export function isBlank(form: CalcForm): boolean {
  return (
    form.offers.length === 1 &&
    !form.yearlyRate &&
    Object.values(form.offers[0]).every((value) => typeof value === 'boolean' || value === '')
  );
}

export function changeCurrency(
  form: CalcForm,
  currency: CurrencyCode,
  settings: FormDefaults,
): CalcForm {
  if (currency === form.currency) return form;
  return moveTo(form, { currency, country: defaultCountry(currency, settings) }, settings, true);
}

export function changeCountry(form: CalcForm, country: Country, settings: FormDefaults): CalcForm {
  if (country === form.country) return form;
  // A rate typed after choosing EUR but before the country already belongs to the new country.
  const clearRate = form.country !== null;
  return moveTo(form, { currency: form.currency, country }, settings, clearRate);
}

/** Amounts and dates stay as typed. The rate, investment and taxes don't (PRD §5.1.3). */
function moveTo(
  form: CalcForm,
  place: Pick<CalcForm, 'currency' | 'country'>,
  settings: FormDefaults,
  clearRate: boolean,
): CalcForm {
  const fresh = emptyForm(settings, place);
  return {
    ...fresh,
    yearlyRate: clearRate ? null : form.yearlyRate,
    offers: isBlank(form) ? fresh.offers : form.offers,
  };
}

/** The text of the rate field: what the user typed or, until then, the reference rate. */
export const rateText = ({ yearlyRate }: CalcForm, reference: Reference | null): string =>
  yearlyRate ?? (reference?.isTypical ? amountText(reference.percent) : '');

/** Changing the UK income tax band resets the tax-free interest to the band's default. */
export function changeIncomeBand(taxes: TaxForm, incomeBand: IncomeBand): TaxForm {
  const { allowanceLeft } = defaultAnswers('GB', incomeBand);
  return { ...taxes, incomeBand, allowanceLeft: amountText(allowanceLeft) };
}

export function changeOffer(form: CalcForm, index: number, patch: Partial<OfferForm>): CalcForm {
  return {
    ...form,
    offers: form.offers.map((offer, i) => (i === index ? { ...offer, ...patch } : offer)),
  };
}

export function addOffer(form: CalcForm): CalcForm {
  return {
    ...form,
    offers: [...form.offers, emptyOffer(form.offers[0].firstPaymentAtPurchase)],
  };
}

/** With only one offer left, the form is a single calculation again. */
export function removeOffer(form: CalcForm, index: number): CalcForm {
  return { ...form, offers: form.offers.filter((_, i) => i !== index) };
}

function offerFormOf(offer: Offer): OfferForm {
  return {
    store: offer.store ?? '',
    cashPrice: amountText(offer.cashPrice),
    totalInstallment: amountText(offer.totalInstallment),
    numberOfMonths: String(offer.numberOfMonths),
    downPayment: offer.downPayment === 0 ? '' : amountText(offer.downPayment),
    firstPaymentAtPurchase: offer.firstPaymentAtPurchase,
  };
}

/**
 * Fills the form with an existing calculation, to modify it. `reference` is the current one of its
 * investment. A rate equal to it counts as not typed, so it still follows the investment.
 */
export function formOf(calculation: Calculation, reference: Reference | null = null): CalcForm {
  const { currency, country, yearlyInterestRate, investment, taxAnswers, offers } = calculation;
  const isReference = reference?.isTypical && yearlyInterestRate === reference.percent / 100;
  return {
    currency,
    country,
    yearlyRate: isReference ? null : percentText(yearlyInterestRate),
    investment,
    taxes: taxFormOf(country, taxAnswers),
    offers: offers.map(offerFormOf),
  };
}
