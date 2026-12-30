/**
 * Financial parameters that change over time: tax rules by country (PRD §5.2.3) and the
 * near-tie limit.
 *
 * When a rule changes, keep the old version and add the new one with its start date, so saved
 * calculations can be rebuilt with the rules of their day. To add a country, add an entry to
 * COUNTRIES and its names to the locale files. The engine doesn't change. People only see the
 * countries of the currencies in offered.ts.
 */

import { OFFERED_CURRENCIES } from './offered';
import type {
  Country,
  CurrencyCode,
  IncomeBand,
  Investment,
  TaxAnswers,
  TaxQuestion,
} from './types';

/** When the rules below were last checked against the sources listed in the PRD. */
export const TAX_RULES_CHECKED_ON = '2026-12-27';

/** A result is a near-tie below this share of the Cash Price. */
export const NEAR_TIE_THRESHOLD = 0.01;

export interface TaxBand {
  upTo: number;
  rate: number;
}

export type TaxRule =
  /** Tax is taken from each withdrawal, at a rate set by the holding period. */
  | { method: 'ON_WITHDRAWAL'; brackets: { maxDays: number; rate: number }[] }
  /** Interest is taxed in the month it is earned, in yearly bands. */
  | { method: 'ON_INTEREST'; bands: TaxBand[]; yearlyBalanceTax: number };

const interestTax = (bands: TaxBand[], yearlyBalanceTax = 0): TaxRule => ({
  method: 'ON_INTEREST',
  bands,
  yearlyBalanceTax,
});

const flat = (rate: number, yearlyBalanceTax = 0) =>
  interestTax([{ upTo: Infinity, rate }], yearlyBalanceTax);

const aboveAllowance = (allowance: number, rate: number) =>
  interestTax([
    { upTo: allowance, rate: 0 },
    { upTo: Infinity, rate },
  ]);

export const NO_TAX = flat(0);

/** Brazil: CDB, RDB and Tesouro Direto (Lei 11.033/2004). */
const BR_REGRESSIVE: TaxRule = {
  method: 'ON_WITHDRAWAL',
  brackets: [
    { maxDays: 180, rate: 0.225 },
    { maxDays: 360, rate: 0.2 },
    { maxDays: 720, rate: 0.175 },
    { maxDays: Infinity, rate: 0.15 },
  ],
};

/** Brazil: LCI, LCA, CRI, CRA and LIG issued from January 1, 2027 (Lei 15.588/2026). */
const BR_LCI_LCA: TaxRule = {
  method: 'ON_WITHDRAWAL',
  brackets: [{ maxDays: Infinity, rate: 0.05 }],
};

/** United States: federal brackets offered to the user. */
export const US_FEDERAL_RATES = [0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

/** United Kingdom: Personal Savings Allowance by income tax band. */
export const UK_ALLOWANCE: Record<IncomeBand, number> = { BASIC: 1000, HIGHER: 500, ADDITIONAL: 0 };

/** United Kingdom: savings rates, oldest first. */
const UK_SAVINGS_RATES: { from: string; rates: Record<IncomeBand, number> }[] = [
  { from: '0000-01-01', rates: { BASIC: 0.2, HIGHER: 0.4, ADDITIONAL: 0.45 } },
  // October 2026 budget. It wasn't law yet on December 29, 2026: before offering GBP, confirm that
  // the Finance Bill 2026-27 passed with these rates.
  { from: '2027-04-06', rates: { BASIC: 0.24, HIGHER: 0.44, ADDITIONAL: 0.49 } },
];

/** Germany: church tax rates offered to the user. */
export const DE_CHURCH_TAX_RATES = [0, 0.08, 0.09];
const DE_ALLOWANCE = 1000;

/** Italy: stamp duty on the balance, per year. */
const IT_STAMP_DUTY = 0.002;

const ES_SAVINGS_BANDS: TaxBand[] = [
  { upTo: 6000, rate: 0.19 },
  { upTo: 50000, rate: 0.21 },
  { upTo: 200000, rate: 0.23 },
  { upTo: 300000, rate: 0.27 },
  { upTo: Infinity, rate: 0.3 },
];

/** The version in force on `date` (YYYY-MM-DD). `versions` go from oldest to newest. */
function inForce<T extends { from: string }>(versions: T[], date: string): T {
  return versions.filter((version) => version.from <= date).at(-1) ?? versions[0];
}

interface InvestmentRules {
  code: Investment;
  /** Tax questions to ask, in display order. */
  questions?: TaxQuestion[];
  /** Built from complete answers, on the day of the calculation. */
  rule: (answers: Required<TaxAnswers>, date: string) => TaxRule;
}

interface CountryRules {
  currency: CurrencyCode;
  /** In display order. The first one is the default. */
  investments: InvestmentRules[];
  /** Banks quote a nominal rate (TNA), which the engine converts (PRD §5.2.6). */
  quotesNominalRate?: boolean;
}

const exempt: InvestmentRules = { code: 'EXEMPT', rule: () => NO_TAX };

export const COUNTRIES: Record<Country, CountryRules> = {
  BR: {
    currency: 'BRL',
    investments: [
      { code: 'TAXED', rule: () => BR_REGRESSIVE },
      { code: 'LCI_LCA', rule: () => BR_LCI_LCA },
      exempt,
    ],
  },
  US: {
    currency: 'USD',
    investments: [
      {
        code: 'TAXED',
        questions: ['federalRate', 'stateRate'],
        rule: (answers) => flat(answers.federalRate + answers.stateRate),
      },
      {
        code: 'GOV_BOND',
        questions: ['federalRate'], // exempt from state tax
        rule: (answers) => flat(answers.federalRate),
      },
      exempt,
    ],
  },
  GB: {
    currency: 'GBP',
    investments: [
      {
        code: 'TAXED',
        questions: ['incomeBand', 'allowanceLeft'],
        rule: (answers, date) =>
          aboveAllowance(
            answers.allowanceLeft,
            inForce(UK_SAVINGS_RATES, date).rates[answers.incomeBand],
          ),
      },
      exempt,
    ],
  },
  AR: { currency: 'ARS', investments: [exempt], quotesNominalRate: true },
  DE: {
    currency: 'EUR',
    investments: [
      {
        code: 'TAXED',
        questions: ['churchTax', 'allowanceLeft'],
        rule: ({ allowanceLeft, churchTax }) =>
          aboveAllowance(allowanceLeft, (1 + 0.055 + churchTax) / (4 + churchTax)),
      },
    ],
  },
  FR: { currency: 'EUR', investments: [{ code: 'TAXED', rule: () => flat(0.314) }, exempt] },
  IT: {
    currency: 'EUR',
    investments: [
      { code: 'TAXED', rule: () => flat(0.26, IT_STAMP_DUTY) },
      { code: 'GOV_BOND', rule: () => flat(0.125, IT_STAMP_DUTY) },
    ],
  },
  ES: { currency: 'EUR', investments: [{ code: 'TAXED', rule: () => interestTax(ES_SAVINGS_BANDS) }] },
  PT: { currency: 'EUR', investments: [{ code: 'TAXED', rule: () => flat(0.28) }] },
  IE: { currency: 'EUR', investments: [{ code: 'TAXED', rule: () => flat(0.33) }, exempt] },
  OTHER_EURO: {
    currency: 'EUR',
    investments: [
      { code: 'TAXED', questions: ['customRate'], rule: (answers) => flat(answers.customRate) },
    ],
  },
};

export const COUNTRY_CODES = Object.keys(COUNTRIES) as Country[];

export const OFFERED_COUNTRIES = COUNTRY_CODES.filter((code) =>
  OFFERED_CURRENCIES.includes(COUNTRIES[code].currency),
);

export const EURO_COUNTRIES = COUNTRY_CODES.filter((code) => COUNTRIES[code].currency === 'EUR');

/** The country a currency implies, or `null` for EUR, where the user has to choose. */
export function countryOf(currency: CurrencyCode): Country | null {
  const countries = COUNTRY_CODES.filter((code) => COUNTRIES[code].currency === currency);
  return countries.length === 1 ? countries[0] : null;
}

export function investmentsOf(country: Country): Investment[] {
  return COUNTRIES[country].investments.map((investment) => investment.code);
}

function rulesOf(country: Country, investment: Investment): InvestmentRules {
  const { investments } = COUNTRIES[country];
  return investments.find((option) => option.code === investment) ?? investments[0];
}

export function taxQuestions(country: Country, investment: Investment): TaxQuestion[] {
  return rulesOf(country, investment).questions ?? [];
}

/** Default answers (PRD §5.1.2). `customRate` has none, because the user has to type it. */
export function defaultAnswers(
  country: Country,
  incomeBand: IncomeBand = 'BASIC',
): Omit<Required<TaxAnswers>, 'customRate'> {
  return {
    federalRate: 0.22,
    stateRate: 0,
    incomeBand,
    allowanceLeft: country === 'GB' ? UK_ALLOWANCE[incomeBand] : DE_ALLOWANCE,
    churchTax: 0,
  };
}

/** The tax rule for an investment, as in force on `date` (YYYY-MM-DD). */
export function taxRuleFor(
  country: Country,
  investment: Investment,
  answers: TaxAnswers,
  date: string,
): TaxRule {
  const complete = { customRate: 0, ...defaultAnswers(country, answers.incomeBand), ...answers };
  return rulesOf(country, investment).rule(complete, date);
}

export function isTaxed(rule: TaxRule): boolean {
  return rule.method === 'ON_WITHDRAWAL'
    ? rule.brackets.some((bracket) => bracket.rate > 0)
    : rule.yearlyBalanceTax > 0 || rule.bands.some((band) => band.rate > 0);
}
