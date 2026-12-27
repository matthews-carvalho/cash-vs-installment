/**
 * Connects a calculation (currency, country and offers) to the engine. The screens, the exports
 * and the history all get their figures from here.
 */

import {
  breakEvenRate,
  compareOffers,
  effectiveToTna,
  implicitYearlyRate,
  simulate,
  tnaToEffective,
  type Comparison,
  type Simulation,
} from './calc';
import { COUNTRIES, taxRuleFor, type TaxRule } from './tax-rules';
import type { Calculation, CalculationSummary, Country, Decision } from './types';

export interface OfferResult extends Simulation {
  /** Effective rate. See `breakEvenRate` for 0 and `null`. */
  breakEvenRate: number | null;
  /** Effective rate, or `null` if there is none. */
  implicitYearlyRate: number | null;
}

export interface ComparisonResult extends Comparison {
  /** Full results of each offer. */
  results: OfferResult[];
  /** Position of the offer to recommend, also when both cost the same. */
  recommended: 0 | 1;
  /** The recommended way to pay it. */
  decision: Decision;
}

export const isComparison = (calculation: Calculation) => calculation.offers.length === 2;

/** The tax rule in force on the day of the calculation. */
export const taxRuleOf = (calculation: Calculation): TaxRule =>
  taxRuleFor(
    calculation.country,
    calculation.investment,
    calculation.taxAnswers,
    calculation.calculatedOn,
  );

/** Current Yearly Interest as the effective rate the engine needs. */
export const effectiveRateOf = ({ country, yearlyInterestRate }: Calculation) =>
  COUNTRIES[country].quotesNominalRate ? tnaToEffective(yearlyInterestRate) : yearlyInterestRate;

/** An effective rate in the kind of rate the country's banks quote. */
export const toQuotedRate = (effectiveRate: number, country: Country) =>
  COUNTRIES[country].quotesNominalRate ? effectiveToTna(effectiveRate) : effectiveRate;

/** Cash against installments for one of the offers (PRD §5.3.1). */
export function evaluateOffer(calculation: Calculation, index = 0): OfferResult {
  const offer = calculation.offers[index];
  const rule = taxRuleOf(calculation);
  return {
    ...simulate(offer, effectiveRateOf(calculation), rule),
    breakEvenRate: breakEvenRate(offer, rule),
    implicitYearlyRate: implicitYearlyRate(offer),
  };
}

/** Two offers for the same product (PRD §5.3.2). */
export function evaluateComparison(calculation: Calculation): ComparisonResult {
  const comparison = compareOffers(
    calculation.offers,
    effectiveRateOf(calculation),
    taxRuleOf(calculation),
  );
  // If both cost the same, prefer the one that can be paid in cash, which is simpler.
  const payableInCash = comparison.costs.findIndex((cost) => cost.decision === 'CASH');
  const recommended = comparison.bestOffer ?? (Math.max(payableInCash, 0) as 0 | 1);
  return {
    ...comparison,
    results: calculation.offers.map((_, index) => evaluateOffer(calculation, index)),
    recommended,
    decision: comparison.costs[recommended].decision,
  };
}

/** The key figures stored with a saved calculation (PRD §8.1). */
export function summarize(calculation: Calculation): CalculationSummary {
  if (isComparison(calculation)) {
    const { decision, isNearTie, bestOffer, savings } = evaluateComparison(calculation);
    return {
      decision,
      isNearTie,
      netAdvantage: null,
      incomeTaxPaid: null,
      breakEvenRate: null,
      bestOffer,
      savings,
    };
  }
  const { decision, isNearTie, netAdvantage, incomeTaxPaid, breakEvenRate } =
    evaluateOffer(calculation);
  return {
    decision,
    isNearTie,
    netAdvantage,
    incomeTaxPaid,
    breakEvenRate,
    bestOffer: null,
    savings: null,
  };
}
