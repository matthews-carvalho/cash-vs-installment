import { breakEvenRate, compareOffers, monthlyRate, simulate, type Plan } from './calc';
import { COUNTRIES, COUNTRY_CODES, taxRuleFor, type TaxRule } from './tax-rules';
import type { Country, Investment, TaxAnswers } from './types';

/** The properties of PRD §5.2.10, on random inputs. The seed is fixed so failures repeat. */

const RUNS = 400;

function randomSource(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const random = randomSource(20261227);
const between = (min: number, max: number) => min + random() * (max - min);
const pick = <T>(options: readonly T[]) => options[Math.floor(random() * options.length)];

function randomOffer(maxMonths = 60): Plan {
  const cashPrice = Math.round(between(50, 60000) * 100) / 100;
  const totalInstallment = Math.round(cashPrice * between(0.95, 1.4) * 100) / 100;
  return {
    cashPrice,
    totalInstallment,
    numberOfMonths: Math.floor(between(2, maxMonths + 1)),
    downPayment: random() < 0.5 ? 0 : Math.round(cashPrice * between(0, 0.8) * 100) / 100,
    firstPaymentAtPurchase: random() < 0.5,
  };
}

interface Setting {
  country: Country;
  investment: Investment;
  rule: TaxRule;
}

function randomSetting(country: Country = pick(COUNTRY_CODES)): Setting {
  const investment = pick(COUNTRIES[country].investments).code;
  const answers: TaxAnswers = {
    federalRate: pick([0.1, 0.22, 0.37]),
    stateRate: between(0, 0.2),
    incomeBand: pick(['BASIC', 'HIGHER', 'ADDITIONAL']),
    allowanceLeft: pick([0, 100, 1000]),
    churchTax: pick([0, 0.08, 0.09]),
    customRate: between(0, 1),
  };
  const date = pick(['2026-12-27', '2027-05-01']);
  return { country, investment, rule: taxRuleFor(country, investment, answers, date) };
}

/** What one real is worth after some months in Brazil, less the tax: `F(m)` in the PRD. */
function growthInBrazil(rate: number, rule: TaxRule) {
  const coefficient = 1 + monthlyRate(rate);
  const taxRate = (month: number) =>
    rule.method === 'ON_WITHDRAWAL'
      ? rule.brackets.find((b) => Math.floor((month * 365) / 12) <= b.maxDays)!.rate
      : 0;
  return (month: number) => 1 + (1 - taxRate(month)) * (coefficient ** month - 1);
}

const lastMonthOf = (offer: Plan) => offer.numberOfMonths - (offer.firstPaymentAtPurchase ? 1 : 0);
const monthsOf = (offer: Plan) => Array.from({ length: lastMonthOf(offer) }, (_, i) => i + 1);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Compares within a tolerance that grows with the amounts, because of floating point. */
function expectMoney(actual: number, expected: number, scale: number) {
  expect(Math.abs(actual - expected)).toBeLessThan(1e-9 * Math.max(scale, 1));
}

function forRandomInputs(check: (offer: Plan, rate: number, setting: Setting) => void, country?: Country) {
  for (let i = 0; i < RUNS; i++) check(randomOffer(), between(0, 0.8), randomSetting(country));
}

describe('engine properties (PRD §5.2.10)', () => {
  it('the money adds up', () => {
    forRandomInputs((offer, rate, { rule }) => {
      const r = simulate(offer, rate, rule);
      const earnings = sum(r.rows.map((row) => row.compoundInterest - row.totalInvested));
      expectMoney(
        offer.totalInstallment -
          r.paidAtPurchase +
          earnings -
          r.incomeTaxPaid -
          r.monthlyInstallment * lastMonthOf(offer),
        r.finalBalanceInstallments,
        offer.totalInstallment,
      );
    });
  });

  it('the invested balance never falls below zero, except in Italy at rates close to 0%', () => {
    forRandomInputs((offer, rate, { country, rule }) => {
      if (country === 'IT' && rate < 0.01) return;
      for (const row of simulate(offer, rate, rule).rows) {
        expect(row.totalInvested).toBeGreaterThan(-1e-6);
      }
    });
  });

  it('Brazil matches an independent closed form', () => {
    forRandomInputs((offer, rate, { rule }) => {
      const last = lastMonthOf(offer);
      const growth = growthInBrazil(rate, rule);
      const r = simulate(offer, rate, rule);
      const deposited =
        offer.totalInstallment -
        r.paidAtPurchase -
        sum(monthsOf(offer).map((m) => r.monthlyInstallment / growth(m)));
      expectMoney(
        r.finalBalanceInstallments,
        deposited * growth(last),
        offer.totalInstallment * (1 + monthlyRate(rate)) ** last,
      );
    }, 'BR');
  });

  it('countries with a single band match an independent closed form', () => {
    forRandomInputs((offer, rate, { rule }) => {
      if (rule.method !== 'ON_INTEREST' || rule.bands.length !== 1) return;
      const last = lastMonthOf(offer);
      const n = 1 + monthlyRate(rate) * (1 - rule.bands[0].rate) - rule.yearlyBalanceTax / 12;
      if (Math.abs(n - 1) < 1e-6) return; // the formula divides by n - 1
      const r = simulate(offer, rate, rule);
      if (r.rows.some((row) => row.totalInvested < 0)) return; // no stamp duty on a debt
      expectMoney(
        r.finalBalanceInstallments,
        (offer.totalInstallment - r.paidAtPurchase) * n ** last -
          (r.monthlyInstallment * (n ** last - 1)) / (n - 1),
        // Dividing by a tiny n - 1 loses precision in the check itself.
        (offer.totalInstallment * n ** last) / Math.min(1, Math.abs(n - 1) * 100),
      );
    });
  });

  it('with several bands, the tax of each year is the band tax on its interest', () => {
    forRandomInputs((offer, rate, { rule }) => {
      if (rule.method !== 'ON_INTEREST' || rule.bands.length === 1) return;
      const { rows } = simulate(offer, rate, rule);
      for (let from = 0; from < rows.length; from += 12) {
        const year = rows.slice(from, from + 12);
        const interest = sum(year.map((row) => row.compoundInterest - row.totalInvested));
        const expected = sum(
          rule.bands.map((band, i) => {
            const floor = i === 0 ? 0 : rule.bands[i - 1].upTo;
            return Math.max(0, Math.min(interest, band.upTo) - floor) * band.rate;
          }),
        );
        expectMoney(sum(year.map((row) => row.incomeTax)), expected, offer.totalInstallment);
      }
    });
  });

  it('in Brazil the less tax, the more money is left: EXEMPT, then LCI_LCA, then TAXED', () => {
    for (let i = 0; i < RUNS; i++) {
      const offer = randomOffer();
      const rate = between(0.01, 0.8);
      const [exempt, lci, taxed] = (['EXEMPT', 'LCI_LCA', 'TAXED'] as const).map(
        (investment) =>
          simulate(offer, rate, taxRuleFor('BR', investment, {}, '2027-05-01'))
            .finalBalanceInstallments,
      );
      expect(exempt).toBeGreaterThan(lci);
      expect(lci).toBeGreaterThan(taxed);
    }
  });

  it('Net Advantage is zero at the break-even rate', () => {
    forRandomInputs((offer, _rate, { rule }) => {
      const rate = breakEvenRate(offer, rule);
      if (rate === null) {
        expect(simulate(offer, 10, rule).decision).toBe('CASH');
      } else if (rate === 0) {
        expect(Math.round(simulate(offer, 0, rule).netAdvantage * 100)).toBeGreaterThanOrEqual(0);
      } else {
        expect(Math.abs(simulate(offer, rate, rule).netAdvantage)).toBeLessThan(0.005);
      }
    });
  });

  it('the Costs Today of a single offer give the same decision as Net Advantage', () => {
    forRandomInputs((offer, rate, { rule }) => {
      const [cost] = compareOffers([offer, offer], rate, rule).costs;
      if (Math.abs(cost.cashCost - cost.installmentsCost) <= 0.02) return;
      expect(cost.decision).toBe(simulate(offer, rate, rule).decision);
    });
  });

  it('ranks offers by cost, whatever their number and their order', () => {
    for (let i = 0; i < 100; i++) {
      const offers = Array.from({ length: pick([2, 3, 5, 12]) }, () => randomOffer());
      const { rule } = randomSetting();
      const rate = between(0.01, 0.8);
      const { costs, ranking, savings } = compareOffers(offers, rate, rule);
      const ranked = ranking.map((index) => costs[index].bestCost);
      expect(ranked).toEqual(costs.map((cost) => cost.bestCost).sort((a, b) => a - b));
      expect(savings).toBe(ranked[1] - ranked[0]);

      const reversed = compareOffers([...offers].reverse(), rate, rule);
      expect(reversed.costs).toEqual([...costs].reverse());
      expect(reversed.savings).toBe(savings);
    }
  });

  it('in Brazil the cost of an offer depends only on its own installments', () => {
    for (let i = 0; i < 100; i++) {
      const offers = Array.from({ length: pick([2, 4, 9]) }, () => randomOffer());
      const { rule } = randomSetting('BR');
      const rate = between(0.01, 0.8);
      const growth = growthInBrazil(rate, rule);
      compareOffers(offers, rate, rule).costs.forEach((cost, index) => {
        const { paidAtPurchase, monthlyInstallment } = simulate(offers[index], rate, rule);
        const installments = monthsOf(offers[index]).map((m) => monthlyInstallment / growth(m));
        expectMoney(cost.installmentsCost, paidAtPurchase + sum(installments), 60000);
      });
    }
  });
});
