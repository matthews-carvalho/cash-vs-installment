/**
 * Domain types shared by the engine, storage and UI. Fields follow PRD §8.
 */

export type CurrencyCode = 'BRL' | 'USD' | 'EUR' | 'GBP' | 'ARS';

export type Country =
  | 'BR'
  | 'US'
  | 'GB'
  | 'AR'
  | 'DE'
  | 'FR'
  | 'IT'
  | 'ES'
  | 'PT'
  | 'IE'
  | 'OTHER_EURO';

export type Investment = 'TAXED' | 'EXEMPT' | 'LCI_LCA' | 'GOV_BOND';

export type IncomeBand = 'BASIC' | 'HIGHER' | 'ADDITIONAL';

export type Decision = 'CASH' | 'INSTALLMENTS';

/** Answers to the tax questions, only for the ones the country asks. Rates are decimals. */
export interface TaxAnswers {
  /** US */
  federalRate?: number;
  /** US */
  stateRate?: number;
  /** GB */
  incomeBand?: IncomeBand;
  /** GB and DE: tax-free interest left per year. */
  allowanceLeft?: number;
  /** DE: 0, 0.08 or 0.09. */
  churchTax?: number;
  /** OTHER_EURO */
  customRate?: number;
}

export type TaxQuestion = keyof TaxAnswers;

export interface Offer {
  store: string | null;
  cashPrice: number;
  /** Everything paid on the plan, down payment included. */
  totalInstallment: number;
  /** Number of installments (2..360), not counting the down payment. */
  numberOfMonths: number;
  downPayment: number;
  /** True if the first installment is due at purchase, false if due in 30 days. */
  firstPaymentAtPurchase: boolean;
}

/** Everything needed to compute a result, or to rebuild a saved one. */
export interface Calculation {
  /** The user's local date (YYYY-MM-DD). Selects the tax rules in force. */
  calculatedOn: string;
  currency: CurrencyCode;
  country: Country;
  /** Current Yearly Interest as typed, as a decimal. In Argentina it is the TNA. */
  yearlyInterestRate: number;
  investment: Investment;
  taxAnswers: TaxAnswers;
  /** One offer, or as many as the user compares. */
  offers: Offer[];
}

/** The key figures stored with a calculation, for listing and filtering. */
export interface CalculationSummary {
  /** For a comparison, the recommended way to pay the best offer. */
  decision: Decision;
  isNearTie: boolean;
  /** `null` for a comparison. */
  netAdvantage: number | null;
  /** `null` for a comparison. */
  incomeTaxPaid: number | null;
  /** Effective rate. `null` if there is none or for a comparison. */
  breakEvenRate: number | null;
  /** Comparison only: position of the best offer. `null` if another one costs the same. */
  bestOffer: number | null;
  /** Comparison only: savings over the next best offer, in today's money. */
  savings: number | null;
}

export interface SavedCalculation extends Calculation, CalculationSummary {
  id: string;
  name: string;
  /** ISO 8601 date and time. Updating the calculation changes it. */
  savedAt: string;
}

/** The calculation on the results screen. */
export interface CurrentCalculation {
  /** The id it has in the history, or will have once it is saved. */
  id: string;
  calculation: Calculation;
}
