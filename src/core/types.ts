/**
 * Domain types shared across the calculation engine, storage, and UI.
 */

export type CurrencyCode = 'BRL' | 'USD' | 'EUR' | 'GBP' | 'ARS';

export type Decision = 'CASH' | 'INSTALLMENTS';

/** Raw, validated inputs for a single calculation. */
export interface CalcInput {
  /** One-time cash price of the item. */
  cashPrice: number;
  /** Total amount paid across all installments. */
  totalInstallment: number;
  /** Number of installment months (2..360). */
  numberOfMonths: number;
  /** Current yearly interest rate as a decimal, e.g. 0.1475 for 14.75%. */
  yearlyInterestRate: number;
}

/** A single month of the amortization simulation. */
export interface AmortizationRow {
  /** 1-based month index. */
  month: number;
  /** Invested balance at the start of this month. */
  totalInvested: number;
  /** Constant monthly growth multiplier (1 + currentMonthlyInterest). */
  coefficient: number;
  /** Balance after applying growth this month (pre-payment). */
  compoundInterest: number;
  /** Installment paid this month (constant). */
  payment: number;
  /** True when the invested balance no longer covers the remaining debt. */
  isNegative: boolean;
}

/** Full result of running the calculation engine. */
export interface CalcResult {
  extraCost: number;
  implicitMonthlyInterest: number;
  implicitYearlyInterest: number;
  monthlyInstallment: number;
  currentMonthlyInterest: number;
  coefficient: number;
  amortization: AmortizationRow[];
  /** Invested balance at month (numberOfMonths + 1). */
  finalInvested: number;
  netAdvantage: number;
  decision: Decision;
}

/** A calculation persisted to local history (PRD §8). */
export interface SavedCalculation {
  id: string;
  name: string;
  /** ISO 8601 timestamp. */
  savedAt: string;
  currency: CurrencyCode;
  cashPrice: number;
  totalInstallment: number;
  numberOfMonths: number;
  /** Yearly interest rate as a decimal. */
  yearlyInterestRate: number;
  decision: Decision;
  netAdvantage: number;
}
