/**
 * The calculation engine (PRD §5.2). Pure: it knows nothing about countries, the interface or
 * storage. Countries only reach it as a TaxRule and an effective yearly rate.
 *
 * Every step keeps full precision. Rounding happens on display, and in the few decisions that
 * the PRD defines "to the cent".
 */

import { NEAR_TIE_THRESHOLD, NO_TAX, type TaxBand, type TaxRule } from './tax-rules';
import type { Decision, Offer } from './types';

/** The part of an offer the math needs. */
export type Plan = Omit<Offer, 'store'>;

/** One month of the amortization table. */
export interface AmortizationRow {
  month: number;
  /** Invested balance at the start of the month. */
  totalInvested: number;
  /** Monthly growth multiplier, 1 + Current Monthly Interest. */
  coefficient: number;
  /** Balance after the month's interest. */
  compoundInterest: number;
  /** The installment paid. */
  payment: number;
  /** Rate of the month's withdrawal. Only for rules that tax withdrawals (Brazil). */
  taxRate: number;
  incomeTax: number;
  /** Gross amount redeemed: the installment plus the tax. */
  withdrawal: number;
  /** The money ran out before this month. Shown in red. */
  isNegative: boolean;
}

export interface Simulation {
  rows: AmortizationRow[];
  monthlyInstallment: number;
  /** Paid on the purchase date: the down payment, plus the first installment if due then. */
  paidAtPurchase: number;
  extraCost: number;
  /** Tax on what is left after the last installment. */
  finalTax: number;
  finalBalanceInstallments: number;
  finalBalanceCash: number;
  /** Installments minus cash, after tax. Positive favors installments. */
  netAdvantage: number;
  /** Total tax of the installments option. */
  incomeTaxPaid: number;
  effectiveTaxRate: number;
  decision: Decision;
  isNearTie: boolean;
}

export interface OfferCost {
  /** Cost Today of paying cash: the Cash Price itself. */
  cashCost: number;
  /** Cost Today of paying in installments. */
  installmentsCost: number;
  bestCost: number;
  /** The best way to pay this offer. */
  decision: Decision;
}

/** Offers are named by their position in the list. */
export interface Comparison {
  /** One per offer, in the order of the list. */
  costs: OfferCost[];
  /** Every offer, from the cheapest to the most expensive. */
  ranking: number[];
  /** The start of `ranking`: the offers that cost the least, to the cent. Usually only one. */
  bestOffers: number[];
  /** Difference to the next offer in `ranking`. */
  savings: number;
  isNearTie: boolean;
}

/** 1,000% a year: the highest rate accepted and the end of the break-even search. */
export const MAX_YEARLY_RATE = 10;

const BISECTION_STEPS = 60;

export const cents = (value: number) => Math.round(value * 100);

export const monthlyRate = (yearlyRate: number) => (1 + yearlyRate) ** (1 / 12) - 1;
export const yearlyFromMonthly = (rate: number) => (1 + rate) ** 12 - 1;

/** Argentina quotes a nominal rate (TNA) for 30-day deposits. */
export const tnaToEffective = (tna: number) => (1 + (tna * 30) / 365) ** (365 / 30) - 1;
export const effectiveToTna = (rate: number) => ((1 + rate) ** (30 / 365) - 1) * (365 / 30);

function schedule(offer: Plan) {
  const payment = (offer.totalInstallment - offer.downPayment) / offer.numberOfMonths;
  return {
    payment,
    paidAtPurchase: offer.downPayment + (offer.firstPaymentAtPurchase ? payment : 0),
    lastMonth: offer.numberOfMonths - (offer.firstPaymentAtPurchase ? 1 : 0),
  };
}

/** Tax on one year of interest, band by band. */
function bandTax(bands: TaxBand[], interest: number) {
  let tax = 0;
  let from = 0;
  for (const { upTo, rate } of bands) {
    if (interest <= from) break;
    tax += (Math.min(interest, upTo) - from) * rate;
    from = upTo;
  }
  return tax;
}

/**
 * Follows one investment until month `horizon`, paying `payment` in months 1 to `lastPayment`
 * (PRD §5.2.4). Fills `rows` only when given, because the searches below run this many times.
 */
function follow(
  start: number,
  payment: number,
  lastPayment: number,
  horizon: number,
  yearlyRate: number,
  rule: TaxRule,
  rows?: AmortizationRow[],
) {
  const coefficient = 1 + monthlyRate(yearlyRate);
  const bracketRate = (month: number) => {
    if (rule.method === 'ON_INTEREST') return 0;
    const days = Math.floor((month * 365) / 12); // not month * 30, see PRD §5.2.3
    return rule.brackets.find((bracket) => days <= bracket.maxDays)!.rate;
  };
  // Share of an amount withdrawn in a given month that goes to tax.
  const taxShare = (month: number) => bracketRate(month) * (1 - coefficient ** -month);

  let totalInvested = start;
  let totalEarnings = 0;
  let taxPaid = 0;
  let yearInterest = 0;
  let yearTax = 0;

  for (let month = 1; month <= horizon; month++) {
    const compoundInterest = totalInvested * coefficient;
    const interest = compoundInterest - totalInvested;
    const due = month <= lastPayment ? payment : 0;
    let withdrawal = due === 0 ? 0 : due / (1 - taxShare(month));
    if (rule.method === 'ON_INTEREST') {
      if (month % 12 === 1) yearInterest = yearTax = 0; // bands and allowance restart every year
      yearInterest += interest;
      const taxBefore = yearTax;
      yearTax = bandTax(rule.bands, yearInterest);
      withdrawal += yearTax - taxBefore;
      withdrawal += (Math.max(totalInvested, 0) * rule.yearlyBalanceTax) / 12;
    }
    const incomeTax = withdrawal - due;
    rows?.push({
      month,
      totalInvested,
      coefficient,
      compoundInterest,
      payment: due,
      taxRate: bracketRate(month),
      incomeTax,
      withdrawal,
      isNegative: cents(totalInvested) < 0,
    });
    totalEarnings += interest;
    taxPaid += incomeTax;
    totalInvested = compoundInterest - withdrawal;
  }

  const finalTax = totalInvested * taxShare(horizon); // 0 when interest is taxed as earned
  return {
    totalEarnings,
    finalTax,
    taxPaid: taxPaid + finalTax,
    finalBalance: totalInvested - finalTax,
  };
}

/** The two balances of an offer on the day of its last installment. */
function settle(offer: Plan, yearlyRate: number, rule: TaxRule, rows?: AmortizationRow[]) {
  const { payment, paidAtPurchase, lastMonth } = schedule(offer);
  const start = offer.totalInstallment - paidAtPurchase;
  const extraCost = offer.totalInstallment - offer.cashPrice;
  return {
    installments: follow(start, payment, lastMonth, lastMonth, yearlyRate, rule, rows),
    cash: follow(extraCost, 0, 0, lastMonth, yearlyRate, rule),
  };
}

/** Cash against installments for one offer (PRD §5.2.5). `yearlyRate` is an effective rate. */
export function simulate(offer: Plan, yearlyRate: number, rule: TaxRule): Simulation {
  const rows: AmortizationRow[] = [];
  const { installments, cash } = settle(offer, yearlyRate, rule, rows);
  const { payment, paidAtPurchase } = schedule(offer);
  const netAdvantage = installments.finalBalance - cash.finalBalance;
  return {
    rows,
    monthlyInstallment: payment,
    paidAtPurchase,
    extraCost: offer.totalInstallment - offer.cashPrice,
    finalTax: installments.finalTax,
    finalBalanceInstallments: installments.finalBalance,
    finalBalanceCash: cash.finalBalance,
    netAdvantage,
    incomeTaxPaid: installments.taxPaid,
    effectiveTaxRate:
      installments.totalEarnings > 0 ? installments.taxPaid / installments.totalEarnings : 0,
    decision: cents(netAdvantage) > 0 ? 'INSTALLMENTS' : 'CASH',
    isNearTie: Math.abs(netAdvantage) < NEAR_TIE_THRESHOLD * offer.cashPrice,
  };
}

/**
 * The effective rate above which installments win (PRD §5.2.6): 0 if they win or tie at any
 * return, `null` if cash wins at any return.
 */
export function breakEvenRate(offer: Plan, rule: TaxRule): number | null {
  const advantage = (rate: number) => {
    const { installments, cash } = settle(offer, rate, rule);
    return installments.finalBalance - cash.finalBalance;
  };
  if (cents(advantage(0)) >= 0) return 0;
  if (advantage(MAX_YEARLY_RATE) <= 0) return null;
  let low = 0;
  let high = MAX_YEARLY_RATE;
  for (let i = 0; i < BISECTION_STEPS; i++) {
    const middle = (low + high) / 2;
    if (advantage(middle) > 0) high = middle;
    else low = middle;
  }
  return high;
}

/** The plan's real yearly interest: the break-even rate when nothing is taxed. */
export const implicitYearlyRate = (offer: Plan) => breakEvenRate(offer, NO_TAX);

/**
 * Compares two or more offers for the same product by Cost Today (PRD §5.2.7). Every option starts
 * with the same money and ends on the same day.
 */
export function compareOffers(offers: Plan[], yearlyRate: number, rule: TaxRule): Comparison {
  const money = Math.max(...offers.flatMap((offer) => [offer.cashPrice, offer.totalInstallment]));
  const horizon = Math.max(...offers.map((offer) => schedule(offer).lastMonth));
  const leftAfter = (price: number) =>
    follow(money - price, 0, 0, horizon, yearlyRate, rule).finalBalance;

  const costs = offers.map((offer): OfferCost => {
    const { payment, paidAtPurchase, lastMonth } = schedule(offer);
    const start = money - paidAtPurchase;
    const target = follow(start, payment, lastMonth, horizon, yearlyRate, rule).finalBalance;
    // Cost Today: the cash price that would leave the same final balance.
    let low = 0;
    let high = money;
    // Italy's stamp duty can make a plan cost more than all the money when rates are close to 0.
    while (leftAfter(high) > target) high *= 2;
    for (let i = 0; i < BISECTION_STEPS; i++) {
      const middle = (low + high) / 2;
      if (leftAfter(middle) > target) low = middle;
      else high = middle;
    }
    const installmentsWin = cents(high) < cents(offer.cashPrice);
    return {
      cashCost: offer.cashPrice,
      installmentsCost: high,
      bestCost: installmentsWin ? high : offer.cashPrice,
      decision: installmentsWin ? 'INSTALLMENTS' : 'CASH',
    };
  });

  const [lowest, next] = costs.map((cost) => cost.bestCost).sort((a, b) => a - b);
  const extra = (index: number) => cents(costs[index].bestCost - lowest);
  // Among offers that cost the same, one that can be paid in cash goes first, because it's simpler.
  const inInstallments = (index: number) => Number(costs[index].decision === 'INSTALLMENTS');
  const ranking = costs
    .map((_, index) => index)
    .sort((a, b) => extra(a) - extra(b) || inInstallments(a) - inInstallments(b));
  const savings = next - lowest;
  const lowestCashPrice = Math.min(...offers.map((offer) => offer.cashPrice));
  return {
    costs,
    ranking,
    bestOffers: ranking.filter((index) => extra(index) === 0),
    savings,
    isNearTie: savings < NEAR_TIE_THRESHOLD * lowestCashPrice,
  };
}
