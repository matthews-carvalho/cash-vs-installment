/**
 * Validation of the input form (PRD §5.1.5), and of calculations read from storage.
 */

import { isCurrencyCode } from '@/utils/currencies';
import { parseDecimal } from '@/utils/parse';
import { MAX_YEARLY_RATE, cents } from './calc';
import type { CalcForm, OfferForm, TaxForm } from './form';
import {
  COUNTRIES,
  DE_CHURCH_TAX_RATES,
  UK_ALLOWANCE,
  US_FEDERAL_RATES,
  investmentsOf,
  taxQuestions,
} from './tax-rules';
import type { Calculation, Country, Investment, Offer, TaxAnswers, TaxQuestion } from './types';

export const MIN_MONTHS = 2;
export const MAX_MONTHS = 360;
export const MAX_STATE_RATE = 0.2;

/** i18n keys under `input.errors`. */
export type ErrorKey =
  | 'required'
  | 'countryRequired'
  | 'invalidNumber'
  | 'integer'
  | 'positive'
  | 'notNegative'
  | 'monthsRange'
  | 'rateRange'
  | 'downPaymentRange'
  | 'stateRateRange'
  | 'customRateRange';

type OfferErrors = Partial<Record<keyof OfferForm, ErrorKey>>;
export type TaxErrors = Partial<Record<TaxQuestion, ErrorKey>>;

export interface FormErrors {
  country?: ErrorKey;
  yearlyRate?: ErrorKey;
  taxes: TaxErrors;
  /** One per offer, in the same order. */
  offers: OfferErrors[];
}

export const NO_ERRORS: FormErrors = { taxes: {}, offers: [] };

const hasAny = (errors: object) => Object.values(errors).some(Boolean);

export const hasErrors = ({ country, yearlyRate, taxes, offers }: FormErrors) =>
  !!country || !!yearlyRate || hasAny(taxes) || offers.some(hasAny);

/** Reads a typed number. `check` returns the error, or `false` if the value is fine. */
function read(
  raw: string,
  check: (value: number) => ErrorKey | false,
  whenBlank?: number,
): { value: number } | { error: ErrorKey } {
  if (raw.trim() === '') return whenBlank === undefined ? { error: 'required' } : { value: whenBlank };
  const value = parseDecimal(raw);
  if (value === null) return { error: 'invalidNumber' };
  const error = check(value);
  return error ? { error } : { value };
}

const outside = (value: number, min: number, max: number) => value < min || value > max;

/** Reads the typed fields of an object, collecting values and errors by field. */
function collect<Field extends string>(fields: Record<Field, ReturnType<typeof read>>) {
  const values = {} as Record<Field, number>;
  const errors: Partial<Record<Field, ErrorKey>> = {};
  for (const field of Object.keys(fields) as Field[]) {
    const result = fields[field];
    if ('error' in result) errors[field] = result.error;
    else values[field] = result.value;
  }
  return { values, errors };
}

function validateOffer(form: OfferForm) {
  const amount = (value: number) => cents(value) <= 0 && 'positive';
  const cashPrice = read(form.cashPrice, amount);
  const totalInstallment = read(form.totalInstallment, amount);
  const limit = Math.min(
    ...[cashPrice, totalInstallment].map((price) => ('value' in price ? price.value : Infinity)),
  );
  return collect({
    cashPrice,
    totalInstallment,
    numberOfMonths: read(form.numberOfMonths, (value) =>
      Number.isInteger(value) ? outside(value, MIN_MONTHS, MAX_MONTHS) && 'monthsRange' : 'integer',
    ),
    downPayment: read(
      form.downPayment,
      (value) => (value < 0 ? 'notNegative' : value >= limit && 'downPaymentRange'),
      0,
    ),
  });
}

/** Reads only the answers the country asks for. */
export function validateTaxes(
  form: TaxForm,
  country: Country,
  investment: Investment,
): { answers: TaxAnswers; errors: TaxErrors } {
  const answers: TaxAnswers = {};
  const errors: TaxErrors = {};
  const typed = (
    question: 'stateRate' | 'allowanceLeft' | 'customRate',
    scale: number,
    check: (value: number) => ErrorKey | false,
    whenBlank?: number,
  ) => {
    const result = read(form[question], check, whenBlank);
    if ('error' in result) errors[question] = result.error;
    else answers[question] = result.value / scale;
  };
  for (const question of taxQuestions(country, investment)) {
    if (question === 'federalRate') answers.federalRate = form.federalRate;
    if (question === 'incomeBand') answers.incomeBand = form.incomeBand;
    if (question === 'churchTax') answers.churchTax = form.churchTax;
    if (question === 'allowanceLeft') {
      typed(question, 1, (value) => value < 0 && 'notNegative');
    }
    if (question === 'stateRate') {
      typed(question, 100, (value) => outside(value, 0, MAX_STATE_RATE * 100) && 'stateRateRange', 0);
    }
    if (question === 'customRate') {
      typed(question, 100, (value) => outside(value, 0, 100) && 'customRateRange');
    }
  }
  return { answers, errors };
}

/** Validates the form. `calculatedOn` is the user's local date. */
export function validateForm(
  form: CalcForm,
  calculatedOn: string,
): { calculation: Calculation | null; errors: FormErrors } {
  const rate = read(
    form.yearlyRate ?? '',
    (value) => outside(value, 0, MAX_YEARLY_RATE * 100) && 'rateRange',
  );
  const taxes = form.country
    ? validateTaxes(form.taxes, form.country, form.investment)
    : { answers: {}, errors: {} };
  const offers = form.offers.map(validateOffer);

  const errors: FormErrors = { taxes: taxes.errors, offers: offers.map((offer) => offer.errors) };
  if (!form.country) errors.country = 'countryRequired';
  if ('error' in rate) errors.yearlyRate = rate.error;

  if (!form.country || 'error' in rate || hasErrors(errors)) {
    return { calculation: null, errors };
  }
  const comparing = offers.length > 1;
  return {
    calculation: {
      calculatedOn,
      currency: form.currency,
      country: form.country,
      yearlyInterestRate: rate.value / 100,
      investment: form.investment,
      taxAnswers: taxes.answers,
      offers: offers.map(({ values }, index) => ({
        ...values,
        store: (comparing && form.offers[index].store.trim()) || null,
        firstPaymentAtPurchase: form.offers[index].firstPaymentAtPurchase,
      })),
    },
    errors,
  };
}

/**
 * The collapsible sections of the form. A single offer only has "advanced", with everything. When
 * comparing, each offer has its own section, known by its position, and "advanced" holds what they
 * share.
 */
export type Section = number | 'advanced';

/** Positions of the offers that have an error. */
export const offersWithErrors = ({ offers }: FormErrors) =>
  offers.flatMap((offer, index) => (hasAny(offer) ? [index] : []));

/** The sections to open so that no error stays hidden. */
export function sectionsWithErrors(errors: FormErrors): Section[] {
  const comparing = errors.offers.length > 1;
  const sections = errors.offers.flatMap((offer, index): Section[] =>
    offer.downPayment ? [comparing ? index : 'advanced'] : [],
  );
  return hasAny(errors.taxes) ? [...sections, 'advanced'] : sections;
}

/** A plan cheaper than cash is unusual enough to ask the user to check the values. */
export function isTotalBelowCash(form: OfferForm): boolean {
  const cashPrice = parseDecimal(form.cashPrice);
  const totalInstallment = parseDecimal(form.totalInstallment);
  return cashPrice !== null && totalInstallment !== null && totalInstallment < cashPrice;
}

// ----- Data read from storage -----

type Unknown<T> = { [Key in keyof T]?: unknown };

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;
const isNumber = (value: unknown, min: number, max = Number.MAX_VALUE): value is number =>
  typeof value === 'number' && value >= min && value <= max;

const ANSWER_CHECKS: Record<TaxQuestion, (value: unknown) => boolean> = {
  federalRate: (value) => US_FEDERAL_RATES.includes(value as number),
  stateRate: (value) => isNumber(value, 0, MAX_STATE_RATE),
  incomeBand: (value) => typeof value === 'string' && value in UK_ALLOWANCE,
  allowanceLeft: (value) => isNumber(value, 0),
  churchTax: (value) => DE_CHURCH_TAX_RATES.includes(value as number),
  customRate: (value) => isNumber(value, 0, 1),
};

/** True if every question asked for the investment has a valid answer. */
export function isTaxAnswers(
  value: unknown,
  country: Country,
  investment: Investment,
): value is TaxAnswers {
  return (
    isObject(value) &&
    taxQuestions(country, investment).every((question) =>
      ANSWER_CHECKS[question]((value as Unknown<TaxAnswers>)[question]),
    )
  );
}

export const isCountry = (value: unknown): value is Country =>
  typeof value === 'string' && Object.hasOwn(COUNTRIES, value);

function isOffer(value: unknown): value is Offer {
  if (!isObject(value)) return false;
  const offer = value as Unknown<Offer>;
  return (
    (offer.store === null || typeof offer.store === 'string') &&
    isNumber(offer.cashPrice, 0.005) &&
    isNumber(offer.totalInstallment, 0.005) &&
    Number.isInteger(offer.numberOfMonths) &&
    isNumber(offer.numberOfMonths, MIN_MONTHS, MAX_MONTHS) &&
    isNumber(offer.downPayment, 0) &&
    offer.downPayment < Math.min(offer.cashPrice, offer.totalInstallment) &&
    typeof offer.firstPaymentAtPurchase === 'boolean'
  );
}

export function isCalculation(value: unknown): value is Calculation {
  if (!isObject(value)) return false;
  const { calculatedOn, currency, country, yearlyInterestRate, investment, taxAnswers, offers } =
    value as Unknown<Calculation>;
  return (
    typeof calculatedOn === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(calculatedOn) &&
    isCurrencyCode(currency) &&
    isCountry(country) &&
    COUNTRIES[country].currency === currency &&
    isNumber(yearlyInterestRate, 0, MAX_YEARLY_RATE) &&
    investmentsOf(country).includes(investment as Investment) &&
    isTaxAnswers(taxAnswers, country, investment as Investment) &&
    Array.isArray(offers) &&
    offers.length > 0 &&
    offers.every(isOffer)
  );
}
