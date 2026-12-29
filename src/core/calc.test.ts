import {
  breakEvenRate,
  compareOffers,
  effectiveToTna,
  implicitYearlyRate,
  simulate,
  tnaToEffective,
  type Plan,
} from './calc';
import { taxRuleFor } from './tax-rules';
import type { Country, Investment, TaxAnswers } from './types';

/** Every reference case of PRD §5.2.9, generated from the tables in the document. */

const plan = (
  cashPrice: number,
  totalInstallment: number,
  numberOfMonths: number,
  downPayment = 0,
  firstPaymentAtPurchase = false,
): Plan => ({ cashPrice, totalInstallment, numberOfMonths, downPayment, firstPaymentAtPurchase });

const DATE = '2027-05-01';
const fixed = (value: number) => value.toFixed(2);
const percent = (rate: number | null) => (rate === null ? null : fixed(rate * 100));

interface Case {
  n: number;
  country: Country;
  offer: Plan;
  /** As typed: a TNA in Argentina. */
  rate: number;
  investment: Investment;
  answers: TaxAnswers;
  /**
   * Monthly Installment, Final Balance (installments), Final Balance (cash), Net Advantage,
   * Income Tax Paid, Effective Tax Rate, Break-even rate, Implicit Yearly Interest, Decision,
   * Near-tie.
   */
  expected: (string | boolean | null)[];
}

// prettier-ignore
const CASES: Case[] = [
  { n: 1, country: 'BR', offer: plan(1808.04, 1903.2, 12, 0, false), rate: 0.1475, investment: 'EXEMPT', answers: {},
    expected: ['158.60', '155.25', '109.20', '46.06', '0.00', '0.00', '10.01', '10.01', 'INSTALLMENTS', false] },
  { n: 2, country: 'BR', offer: plan(1808.04, 1903.2, 12, 0, false), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['158.60', '123.43', '106.74', '16.69', '30.54', '19.84', '12.58', '10.01', 'INSTALLMENTS', true] },
  { n: 3, country: 'BR', offer: plan(1808.04, 1903.2, 12, 0, false), rate: 0.1475, investment: 'LCI_LCA', answers: {},
    expected: ['158.60', '147.21', '108.49', '38.71', '7.75', '5.00', '10.54', '10.01', 'INSTALLMENTS', false] },
  { n: 4, country: 'BR', offer: plan(1808.04, 1903.2, 12, 0, true), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['158.60', '102.82', '105.39', '-2.57', '26.55', '20.52', '15.16', '11.97', 'CASH', true] },
  { n: 5, country: 'BR', offer: plan(1808.04, 1903.2, 12, 300, false), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['133.60', '103.98', '106.74', '-2.76', '25.73', '19.84', '15.18', '12.07', 'CASH', true] },
  { n: 6, country: 'BR', offer: plan(1808.04, 1903.2, 12, 300, true), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['133.60', '86.61', '105.39', '-18.78', '22.36', '20.52', '18.34', '14.47', 'CASH', false] },
  { n: 7, country: 'BR', offer: plan(1200, 1200, 10, 0, false), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['120.00', '64.29', '0.00', '64.29', '16.71', '20.63', '0.00', '0.00', 'INSTALLMENTS', false] },
  { n: 8, country: 'BR', offer: plan(1000, 1150, 6, 0, false), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['191.67', '37.61', '158.55', '-120.94', '10.42', '21.70', '84.05', '62.81', 'CASH', false] },
  { n: 9, country: 'BR', offer: plan(3000, 3600, 30, 0, false), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['120.00', '661.83', '809.37', '-147.54', '130.53', '16.47', '18.73', '15.65', 'CASH', false] },
  { n: 10, country: 'BR', offer: plan(1000, 2200, 2, 0, true), rate: 0.1475, investment: 'TAXED', answers: {},
    expected: ['1100.00', '9.83', '1210.72', '-1200.89', '2.85', '22.50', null, null, 'CASH', false] },
  { n: 11, country: 'BR', offer: plan(300, 330, 12, 0, true), rate: 0.11, investment: 'EXEMPT', answers: {},
    expected: ['27.50', '16.80', '33.01', '-16.21', '0.00', '0.00', '23.62', '23.62', 'CASH', false] },
  { n: 12, country: 'US', offer: plan(1900, 1925, 12, 0, false), rate: 0.045, investment: 'TAXED', answers: { federalRate: 0.22, stateRate: 0.05 },
    expected: ['160.42', '34.23', '25.82', '8.42', '12.66', '27.00', '3.37', '2.45', 'INSTALLMENTS', true] },
  { n: 13, country: 'US', offer: plan(1900, 1925, 12, 0, false), rate: 0.045, investment: 'GOV_BOND', answers: { federalRate: 0.22 },
    expected: ['160.42', '36.63', '25.87', '10.75', '10.33', '22.00', '3.15', '2.45', 'INSTALLMENTS', true] },
  { n: 14, country: 'GB', offer: plan(30000, 31000, 24, 0, false), rate: 0.045, investment: 'TAXED', answers: { incomeBand: 'HIGHER' },
    expected: ['1291.67', '1239.15', '1092.03', '147.12', '252.85', '16.95', '3.80', '3.21', 'INSTALLMENTS', true] },
  { n: 15, country: 'DE', offer: plan(1900, 1925, 12, 0, false), rate: 0.025, investment: 'TAXED', answers: {},
    expected: ['160.42', '26.17', '25.62', '0.54', '0.00', '0.00', '2.45', '2.45', 'INSTALLMENTS', true] },
  { n: 16, country: 'DE', offer: plan(1900, 1925, 12, 0, false), rate: 0.025, investment: 'TAXED', answers: { churchTax: 0.09, allowanceLeft: 0 },
    expected: ['160.42', '18.76', '25.45', '-6.69', '7.29', '28.00', '3.41', '2.45', 'CASH', true] },
  { n: 17, country: 'IT', offer: plan(2000, 2000, 12, 0, false), rate: 0.025, investment: 'TAXED', answers: {},
    expected: ['166.67', '17.83', '0.00', '17.83', '9.22', '34.09', '0.27', '0.00', 'INSTALLMENTS', true] },
  { n: 18, country: 'ES', offer: plan(400000, 412000, 24, 0, false), rate: 0.03, investment: 'TAXED', answers: {},
    expected: ['17166.67', '10536.09', '12588.74', '-2052.65', '2558.21', '19.54', '3.61', '2.89', 'CASH', true] },
  { n: 19, country: 'PT', offer: plan(1000, 1030, 10, 100, true), rate: 0.025, investment: 'TAXED', answers: {},
    expected: ['93.00', '6.26', '30.40', '-24.15', '2.43', '28.00', '12.99', '9.20', 'CASH', false] },
  { n: 20, country: 'AR', offer: plan(1000000, 1180000, 6, 0, false), rate: 0.37, investment: 'EXEMPT', answers: {},
    expected: ['196666.67', '141082.49', '215982.98', '-74900.48', '0.00', '0.00', '59.31', '78.45', 'CASH', false] },
];

function run({ country, offer, rate, investment, answers }: Case, date = DATE) {
  const rule = taxRuleFor(country, investment, answers, date);
  const isArgentina = country === 'AR';
  const result = simulate(offer, isArgentina ? tnaToEffective(rate) : rate, rule);
  const breakEven = breakEvenRate(offer, rule);
  return {
    ...result,
    breakEven: isArgentina && breakEven !== null ? effectiveToTna(breakEven) : breakEven,
    implicit: implicitYearlyRate(offer),
  };
}

const caseNumber = (n: number) => CASES.find((c) => c.n === n)!;

describe('reference cases (PRD §5.2.9)', () => {
  it.each(CASES)('case $n ($country, $investment)', (c) => {
    const r = run(c);
    expect([
      fixed(r.monthlyInstallment),
      fixed(r.finalBalanceInstallments),
      fixed(r.finalBalanceCash + 0),
      fixed(r.netAdvantage),
      fixed(r.incomeTaxPaid),
      percent(r.effectiveTaxRate),
      percent(r.breakEven),
      percent(r.implicit),
      r.decision,
      r.isNearTie,
    ]).toEqual(c.expected);
  });

  it('case 14 still uses the 40% rate on the day before the UK rates change', () => {
    const r = run(caseNumber(14), '2027-04-05');
    expect([fixed(r.netAdvantage), fixed(r.incomeTaxPaid), percent(r.breakEven)]).toEqual([
      '171.33',
      '229.98',
      '3.72',
    ]);
    expect(fixed(run(caseNumber(14), '2027-04-06').netAdvantage)).toBe('147.12');
  });

  it('converts a TNA of 37% to an effective 43.98%, and back', () => {
    expect(percent(tnaToEffective(0.37))).toBe('43.98');
    expect(effectiveToTna(tnaToEffective(0.37))).toBeCloseTo(0.37, 12);
  });
});

describe('amortization tables (PRD §5.2.9)', () => {
  it('case 2, taxed on withdrawal', () => {
    const { rows, finalTax, finalBalanceInstallments } = run(caseNumber(2));
    // prettier-ignore
    expect(
      rows.map((r) => [
        String(r.month), fixed(r.totalInvested), fixed(r.compoundInterest),
        (r.taxRate * 100).toFixed(1), fixed(r.incomeTax), fixed(r.withdrawal), fixed(r.payment),
      ]),
    ).toEqual([
    ['1', '1903.20', '1925.15', '22.5', '0.41', '159.01', '158.60'],
    ['2', '1766.14', '1786.50', '22.5', '0.81', '159.41', '158.60'],
    ['3', '1627.09', '1645.85', '22.5', '1.22', '159.82', '158.60'],
    ['4', '1486.04', '1503.17', '22.5', '1.62', '160.22', '158.60'],
    ['5', '1342.96', '1358.45', '22.5', '2.01', '160.61', '158.60'],
    ['6', '1197.83', '1211.64', '20.0', '2.14', '160.74', '158.60'],
    ['7', '1050.91', '1063.03', '20.0', '2.48', '161.08', '158.60'],
    ['8', '901.94', '912.34', '20.0', '2.83', '161.43', '158.60'],
    ['9', '750.91', '759.57', '20.0', '3.17', '161.77', '158.60'],
    ['10', '597.80', '604.69', '20.0', '3.51', '162.11', '158.60'],
    ['11', '442.58', '447.68', '20.0', '3.85', '162.45', '158.60'],
    ['12', '285.23', '288.52', '17.5', '3.65', '162.25', '158.60'],
    ]);
    expect(rows[0].coefficient).toBeCloseTo(1.011531452, 9);
    expect([fixed(finalTax), fixed(finalBalanceInstallments)]).toEqual(['2.84', '123.43']);
  });

  it('case 14, taxed as interest is earned', () => {
    let yearInterest = 0;
    const table = run(caseNumber(14)).rows.map((r) => {
      const interest = r.compoundInterest - r.totalInvested;
      yearInterest = r.month % 12 === 1 ? interest : yearInterest + interest;
      // prettier-ignore
      return [
        String(r.month), fixed(r.totalInvested), fixed(interest), fixed(yearInterest),
        fixed(r.incomeTax), fixed(r.withdrawal), fixed(r.payment),
      ];
    });
    // prettier-ignore
    const expected = [
    ['1', '31000.00', '113.92', '113.92', '0.00', '1291.67', '1291.67'],
    ['4', '27453.76', '100.89', '429.64', '0.00', '1291.67', '1291.67'],
    ['5', '26262.98', '96.51', '526.16', '11.51', '1303.18', '1291.67'],
    ['6', '25056.31', '92.08', '618.23', '40.51', '1332.18', '1291.67'],
    ['12', '17577.31', '64.59', '1074.67', '28.42', '1320.09', '1291.67'],
    ['13', '16321.81', '59.98', '59.98', '0.00', '1291.67', '1291.67'],
    ['24', '2521.55', '9.27', '417.33', '0.00', '1291.67', '1291.67'],
    ];
    expect(table.filter(([month]) => expected.some((row) => row[0] === month))).toEqual(expected);
  });

  it('matches the spreadsheet in case 1', () => {
    const { rows } = run(caseNumber(1));
    expect([1, 2, 3, 12].map((month) => fixed(rows[month - 1].totalInvested))).toEqual([
      '1903.20',
      '1766.55',
      '1628.32',
      '310.28',
    ]);
  });
});

describe('comparing offers (PRD §5.2.9)', () => {
  const brazil = (investment: Investment) => taxRuleFor('BR', investment, {}, DATE);
  const tv = [plan(854.91, 899.9, 7), plan(930.57, 930.6, 18)];

  it.each([
    ['C1', tv, 0.1475, brazil('TAXED'), ['867.98', 'CASH', '851.87', 'INSTALLMENTS'], [1], '3.04', true],
    ['C2', tv, 0.1475, brazil('EXEMPT'), ['859.79', 'CASH', '836.04', 'INSTALLMENTS'], [1], '18.87', false],
    ['C3', [plan(1000, 1150, 6), plan(980, 1176, 12)], 0.1475, brazil('TAXED'), ['1114.42', 'CASH', '1108.00', 'CASH'], [1], '20.00', false],
    ['C4', [plan(500, 520, 5), plan(500, 550, 10)], 0.1475, brazil('TAXED'), ['506.30', 'CASH', '523.15', 'CASH'], [0, 1], '0.00', true],
    ['C5', [plan(30000, 31000, 24), plan(29900, 31200, 36, 3000)], 0.045, taxRuleFor('GB', 'TAXED', { incomeBand: 'HIGHER' }, DATE), ['29869.10', 'INSTALLMENTS', '29690.40', 'INSTALLMENTS'], [1], '178.70', true],
  ] as const)('case %s', (_name, offers, rate, rule, costs, bestOffers, savings, isNearTie) => {
    const r = compareOffers([...offers], rate, rule);
    expect(r.costs.flatMap((c) => [fixed(c.installmentsCost), c.decision])).toEqual(costs);
    expect(r.bestOffers).toEqual(bestOffers);
    expect(fixed(r.savings)).toBe(savings);
    expect(r.isNearTie).toBe(isNearTie);
  });

  // The expected costs were calculated outside the app, by dividing each installment by what one
  // real, invested until its month, is worth after tax.
  it('ranks any number of offers, and compares the best one with the second', () => {
    const offers = [...tv, plan(849, 989, 10), plan(899, 899, 10, 0, true)];
    const r = compareOffers(offers, 0.1475, brazil('TAXED'));
    expect(r.costs.flatMap((c) => [fixed(c.installmentsCost), c.decision])).toEqual([
      '867.98', 'CASH', '851.87', 'INSTALLMENTS', '940.71', 'CASH', '863.07', 'INSTALLMENTS',
    ]);
    expect(r.ranking).toEqual([2, 1, 0, 3]);
    expect([r.bestOffers, fixed(r.savings), r.isNearTie]).toEqual([[2], '2.87', true]);
  });

  it('finds a tie between only some of the offers', () => {
    const offers = [plan(500, 550, 10), plan(520, 560, 4), plan(500, 520, 5)];
    const r = compareOffers(offers, 0.1475, brazil('TAXED'));
    expect(r).toMatchObject({ ranking: [0, 2, 1], bestOffers: [0, 2], savings: 0, isNearTie: true });
  });

  it('puts the offer payable in cash first when two cost the same', () => {
    const inInstallments = tv[1]; // costs 851.87
    const r = compareOffers([inInstallments, plan(851.87, 900, 7)], 0.1475, brazil('TAXED'));
    expect(r.costs.map((c) => c.decision)).toEqual(['INSTALLMENTS', 'CASH']);
    expect(r).toMatchObject({ ranking: [1, 0], bestOffers: [1, 0] });
  });

  it('finds a Cost Today above all the money, which the Italian stamp duty causes at 0%', () => {
    const rule = taxRuleFor('IT', 'TAXED', {}, DATE);
    const offer = plan(1900, 2000, 12);
    const alone = compareOffers([offer, plan(1950, 2000, 12)], 0, rule);
    const withMoreMoney = compareOffers([offer, plan(5000, 5000, 12)], 0, rule);
    // Not identical, because there is no stamp duty on a negative balance.
    expect(alone.costs[0].installmentsCost).toBeCloseTo(2002.16, 1);
    expect(withMoreMoney.costs[0].installmentsCost).toBeCloseTo(2002.16, 1);
  });
});
