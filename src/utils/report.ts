/**
 * The text of a result. The screens, the PNG and the PDF all build on these rows, so they always
 * show the same figures.
 */

import {
  isComparison,
  taxRuleOf,
  toQuotedRate,
  type ComparisonResult,
  type OfferResult,
} from '@/core/evaluate';
import { COUNTRIES, isTaxed, taxQuestions } from '@/core/tax-rules';
import type { Calculation, Country, Offer } from '@/core/types';
import i18n from '@/i18n';
import { formatCurrency, formatNumber, formatPercent, formatTaxRate } from './format';

export interface Row {
  label: string;
  value: string;
}

export interface Table {
  header: string[];
  rows: string[][];
  /** Positions of the rows to show in red. */
  redRows?: number[];
}

const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);

export const offerName = (offer: Offer, index: number) =>
  offer.store ?? t('input.offer', { letter: 'AB'[index] });

/** A yearly rate with its kind, e.g. "12,58% ao ano" or, in Argentina, "TNA de 59,31%". */
function yearlyRateText(effectiveRate: number, country: Country) {
  const rate = formatPercent(toQuotedRate(effectiveRate, country));
  return t(COUNTRIES[country].quotesNominalRate ? 'results.tna' : 'results.yearly', { rate });
}

/** The tax applied, e.g. "IR de 22,5% a 15%, conforme o prazo" or "22% federal + 0% estadual". */
export function taxText(calculation: Calculation): string {
  const { country, investment, taxAnswers, currency } = calculation;
  const rule = taxRuleOf(calculation);
  if (!isTaxed(rule)) return t('tax.exempt');

  const questions = taxQuestions(country, investment);
  if (questions.includes('federalRate')) {
    return [
      t('tax.federal', { rate: formatTaxRate(taxAnswers.federalRate ?? 0) }),
      ...(questions.includes('stateRate')
        ? [t('tax.state', { rate: formatTaxRate(taxAnswers.stateRate ?? 0) })]
        : []),
    ].join(' + ');
  }
  if (rule.method === 'ON_WITHDRAWAL') {
    const rates = rule.brackets.map((bracket) => formatTaxRate(bracket.rate));
    return rates.length === 1
      ? t('tax.flat', { rate: rates[0] })
      : t('tax.holdingPeriod', { first: rates[0], last: rates[rates.length - 1] });
  }
  const bands = rule.bands.filter((band) => band.upTo > 0);
  const rates = bands.map((band) => formatTaxRate(band.rate));
  const last = rates[rates.length - 1];
  const interest =
    bands.length === 1
      ? t('tax.flat', { rate: last })
      : bands[0].rate === 0
        ? t('tax.aboveAllowance', { rate: last, allowance: formatCurrency(bands[0].upTo, currency) })
        : t('tax.bands', { first: rates[0], last });
  return rule.yearlyBalanceTax > 0
    ? `${interest} + ${t('tax.stampDuty', { rate: formatTaxRate(rule.yearlyBalanceTax) })}`
    : interest;
}

export const investmentName = (calculation: Calculation) =>
  t(`investments.${calculation.country}.${calculation.investment}`);

/** Country, investment and tax applied (PRD §5.3.1). */
export const taxLine = (calculation: Calculation) =>
  [t(`countries.${calculation.country}`), investmentName(calculation), taxText(calculation)].join(
    ' · ',
  );

/** How an offer is paid, e.g. "18x de R$ 51,70" or "R$ 300,00 + 12x de R$ 133,60". */
export function planText(offer: Offer, { currency }: Calculation): string {
  const amount = (offer.totalInstallment - offer.downPayment) / offer.numberOfMonths;
  const plan = t('comparison.installments', {
    count: offer.numberOfMonths,
    amount: formatCurrency(amount, currency),
  });
  return offer.downPayment === 0
    ? plan
    : t('comparison.downPayment', { amount: formatCurrency(offer.downPayment, currency), plan });
}

export function breakEvenText(rate: number | null, country: Country): string {
  if (rate === null) return t('results.cashAlwaysWins');
  if (rate === 0) return t('results.installmentsAlwaysWin');
  return yearlyRateText(rate, country);
}

/** The real rate of the plan. It is always an effective rate, called TEA in Argentina. */
function implicitText(rate: number | null, country: Country): string {
  if (rate === null) return '—';
  return t(COUNTRIES[country].quotesNominalRate ? 'results.tea' : 'results.yearly', {
    rate: formatPercent(rate),
  });
}

/** The figures of a single offer that follow Net Advantage and the break-even rate. */
export function figureRows(calculation: Calculation, result: OfferResult): Row[] {
  const { currency, country } = calculation;
  const rows = [
    {
      label: t('results.implicitYearly'),
      value: implicitText(result.implicitYearlyRate, country),
    },
    { label: t('results.extraCost'), value: formatCurrency(result.extraCost, currency) },
    {
      label: t('results.monthlyInstallment'),
      value: formatCurrency(result.monthlyInstallment, currency),
    },
  ];
  if (isTaxed(taxRuleOf(calculation))) {
    rows.push(
      { label: t('results.incomeTaxPaid'), value: formatCurrency(result.incomeTaxPaid, currency) },
      { label: t('results.effectiveTaxRate'), value: formatPercent(result.effectiveTaxRate) },
    );
  }
  return rows;
}

/** What the user typed for one offer. */
export function offerRows(calculation: Calculation, index: number): Row[] {
  const { currency, offers } = calculation;
  const offer = offers[index];
  return [
    { label: t('input.cashPrice'), value: formatCurrency(offer.cashPrice, currency) },
    { label: t('input.totalInstallment'), value: formatCurrency(offer.totalInstallment, currency) },
    { label: t('input.numberOfMonths'), value: String(offer.numberOfMonths) },
    { label: t('input.downPayment'), value: formatCurrency(offer.downPayment, currency) },
    {
      label: t('input.firstPayment'),
      value: t(
        offer.firstPaymentAtPurchase ? 'input.firstPaymentAtPurchase' : 'input.firstPaymentIn30Days',
      ),
    },
  ];
}

/** The rate as typed, which both offers share. */
export function rateRow({ country, yearlyInterestRate }: Calculation): Row {
  const rate = formatPercent(yearlyInterestRate);
  return {
    label: t('input.yearlyRate'),
    value: COUNTRIES[country].quotesNominalRate ? t('results.tna', { rate }) : rate,
  };
}

/** The amortization table (PRD §5.3.1). Tax columns only appear when they apply. */
export function amortizationTable(calculation: Calculation, result: OfferResult): Table {
  const rule = taxRuleOf(calculation);
  const taxed = isTaxed(rule);
  const columns: [string, (row: OfferResult['rows'][number]) => string][] = [
    ['colMonth', (row) => String(row.month)],
    ['colInvested', (row) => formatNumber(row.totalInvested)],
    ['colCoefficient', (row) => formatNumber(row.coefficient, 6)],
    ['colCompound', (row) => formatNumber(row.compoundInterest)],
  ];
  if (taxed && rule.method === 'ON_WITHDRAWAL') {
    columns.push(['colTaxRate', (row) => formatTaxRate(row.taxRate)]);
  }
  if (taxed) {
    columns.push(
      ['colIncomeTax', (row) => formatNumber(row.incomeTax)],
      ['colWithdrawal', (row) => formatNumber(row.withdrawal)],
    );
  }
  columns.push(['colPayment', (row) => formatNumber(row.payment)]);
  return {
    header: columns.map(([key]) => t(`results.${key}`)),
    rows: result.rows.map((row) => columns.map(([, text]) => text(row))),
    redRows: result.rows.flatMap((row, index) => (row.isNegative ? [index] : [])),
  };
}

/** What follows the table, so the user can see where Net Advantage comes from. */
export function balanceRows(calculation: Calculation, result: OfferResult): Row[] {
  const money = (value: number) => formatCurrency(value, calculation.currency);
  const rows = [
    { label: t('results.finalBalanceInstallments'), value: money(result.finalBalanceInstallments) },
    { label: t('results.finalBalanceCash'), value: money(result.finalBalanceCash) },
    { label: t('results.netAdvantage'), value: money(result.netAdvantage) },
  ];
  if (taxRuleOf(calculation).method === 'ON_WITHDRAWAL') {
    rows.unshift({ label: t('results.finalTax'), value: money(result.finalTax) });
  }
  if (result.paidAtPurchase > 0) {
    rows.unshift({ label: t('results.paidAtPurchase'), value: money(result.paidAtPurchase) });
  }
  return rows;
}

export interface Option {
  /** Way to pay. */
  way: string;
  totalPaid: string;
  costToday: string;
  isBest: boolean;
}

/** The two ways to pay one of the offers of a comparison (PRD §5.3.2). */
export function offerOptions(
  calculation: Calculation,
  comparison: ComparisonResult,
  index: number,
): Option[] {
  const { currency, offers } = calculation;
  const offer = offers[index];
  const cost = comparison.costs[index];
  const isBest = (decision: string) =>
    comparison.recommended === index && comparison.decision === decision;
  return [
    {
      way: t('comparison.cash'),
      totalPaid: formatCurrency(offer.cashPrice, currency),
      costToday: formatCurrency(cost.cashCost, currency),
      isBest: isBest('CASH'),
    },
    {
      way: planText(offer, calculation),
      totalPaid: formatCurrency(offer.totalInstallment, currency),
      costToday: formatCurrency(cost.installmentsCost, currency),
      isBest: isBest('INSTALLMENTS'),
    },
  ];
}

export interface Notice {
  text: string;
  tone: 'info' | 'warning';
}

/** The messages that go with a recommendation (PRD §5.3.1). */
export function noticesOf(
  { offers }: Calculation,
  { isNearTie, decision }: Pick<OfferResult, 'isNearTie' | 'decision'>,
): Notice[] {
  const notices: Notice[] = [];
  if (offers.length === 1 && offers[0].totalInstallment < offers[0].cashPrice) {
    notices.push({ text: t('input.totalBelowCash'), tone: 'warning' });
  }
  if (isNearTie) notices.push({ text: t('results.nearTie'), tone: 'info' });
  if (decision === 'INSTALLMENTS') {
    notices.push({ text: t('results.moneyWarning'), tone: 'warning' });
  }
  return notices;
}

export interface Headline {
  title: string;
  subtitle: string;
}

export function offerHeadline(result: OfferResult): Headline {
  return result.decision === 'INSTALLMENTS'
    ? { title: t('results.payInstallments'), subtitle: t('results.installmentsSubtitle') }
    : { title: t('results.payCash'), subtitle: t('results.cashSubtitle') };
}

/** The store and the way to pay, then how much it saves (PRD §5.3.2). */
export function comparisonHeadline(
  calculation: Calculation,
  comparison: ComparisonResult,
): Headline & { wayToPay?: string } {
  const { currency, offers } = calculation;
  const { bestOffer, costs, decision, savings } = comparison;
  if (bestOffer === null) {
    const cost = formatCurrency(costs[0].bestCost, currency);
    return {
      title: t('comparison.sameCost'),
      subtitle: t('comparison.sameCostSubtitle', { cost }),
    };
  }
  const offer = offers[bestOffer];
  const other = bestOffer === 0 ? 1 : 0;
  return {
    title: t('comparison.bestOffer', { store: offerName(offer, bestOffer) }),
    wayToPay:
      decision === 'CASH'
        ? t('comparison.payCash', { price: formatCurrency(offer.cashPrice, currency) })
        : planText(offer, calculation),
    subtitle: t('comparison.savings', {
      savings: formatCurrency(savings, currency),
      store: offerName(offers[other], other),
    }),
  };
}

/** A name for exported files, e.g. "cash-vs-installments-tv-55-polegadas". */
export function fileName(calculation: Calculation, name?: string): string {
  const title = name ?? (isComparison(calculation) ? t('comparison.title') : t('results.title'));
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return ['cash-vs-installments', slug].filter(Boolean).join('-');
}
