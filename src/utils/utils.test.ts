import i18n from '@/i18n';
import { daysBefore, maskDate, parseDate, toIsoDate } from './date';
import {
  amountText,
  currencySymbol,
  formatCurrency,
  formatDate,
  formatPercent,
  formatTaxRate,
  percentText,
} from './format';
import { parseDecimal } from './parse';

// Intl separates the symbol with a no-break space.
const plain = (text: string) => text.replace(/\s/g, ' ');

afterEach(() => i18n.changeLanguage('pt-BR'));

describe('parseDecimal', () => {
  it.each([
    ['14,75', 14.75],
    ['1.808,04', 1808.04],
    ['1.808', 1808], // a period separates thousands in Portuguese
    ['1.000.000', 1000000],
    ['1808', 1808],
    [' R$ 1.903,20 ', 1903.2],
    ['14,75%', 14.75],
    [',5', 0.5],
    ['12,', 12],
    ['-5', -5],
    // Only possible in the other format: typed on a keyboard with a "." decimal key.
    ['14.75', 14.75],
    ['1808.04', 1808.04],
    ['0.125', 0.125],
    ['1,808.04', 1808.04],
  ])('reads "%s" in Portuguese', (text, value) => {
    expect(parseDecimal(text)).toBe(value);
  });

  it.each([['1,808', 1808], ['1,808.04', 1808.04], ['14.75', 14.75], ['14,75', 14.75]])(
    'reads "%s" in English',
    (text, value) => {
      i18n.changeLanguage('en');
      expect(parseDecimal(text)).toBe(value);
    },
  );

  it.each(['', '-', ',', 'abc', '12abc', '1.2.3', '1,2,3', '1.80.8', '--5', '1e5'])(
    'rejects "%s"',
    (text) => expect(parseDecimal(text)).toBeNull(),
  );
});

describe('formats follow the language of the app, not the currency', () => {
  it('money in Portuguese', () => {
    expect(plain(formatCurrency(1808.04, 'BRL'))).toBe('R$ 1.808,04');
    expect(plain(formatCurrency(1808.04, 'USD'))).toBe('US$ 1.808,04');
    expect(plain(formatCurrency(1808.04, 'EUR'))).toBe('€ 1.808,04');
    expect(plain(formatCurrency(1808.04, 'GBP'))).toBe('£ 1.808,04');
    expect(plain(formatCurrency(1808.04, 'ARS'))).toBe('ARS 1.808,04');
    expect(plain(formatCurrency(-2.57, 'BRL'))).toBe('-R$ 2,57');
  });

  it('money and rates in English', () => {
    i18n.changeLanguage('en');
    expect(plain(formatCurrency(1808.04, 'USD'))).toBe('$1,808.04');
    expect(formatPercent(0.1475)).toBe('14.75%');
  });

  it('never shows a negative zero', () => {
    expect(plain(formatCurrency(-0.004, 'BRL'))).toBe('R$ 0,00');
    expect(formatPercent(-0.000001)).toBe('0,00%');
  });

  it('symbols, rates and dates', () => {
    expect(['BRL', 'USD', 'EUR', 'GBP', 'ARS'].map((c) => currencySymbol(c as 'BRL'))).toEqual([
      'R$', 'US$', '€', '£', 'ARS',
    ]);
    expect([0.225, 0.05, 0.26375, 1.055 / 4 + 0.0018].map(formatTaxRate)).toEqual([
      '22,5%', '5%', '26,375%', '26,555%',
    ]);
    expect(formatDate('2026-12-27')).toBe('27/12/2026');
  });

  it('writes numbers back the way the user types them', () => {
    expect([3000, 1808.04, 1903.2, 0.125].map(amountText)).toEqual(['3.000', '1.808,04', '1.903,20', '0,125']);
    expect([0.1475, 0.14, 0.07, 10].map(percentText)).toEqual(['14,75', '14', '7', '1.000']);
  });

  it('reads back everything it writes', () => {
    for (const value of [0.01, 1.5, 999.99, 1000, 1808.04, 1234567.89]) {
      expect(parseDecimal(amountText(value))).toBe(value);
    }
  });
});

describe('dates', () => {
  it('uses the local day, not the UTC day', () => {
    expect(toIsoDate(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27');
    expect(toIsoDate(new Date(2026, 11, 27, 0, 1))).toBe('2026-12-27');
  });

  it('counts days back across months and years', () => {
    expect(daysBefore('2026-12-30', 30)).toBe('2026-11-30');
    expect(daysBefore('2027-01-05', 30)).toBe('2026-12-06');
    expect(daysBefore('2028-03-01', 1)).toBe('2028-02-29');
  });

  it('adds the slashes while typing', () => {
    expect(['2', '27', '271', '27122026', '27/12/20269'].map(maskDate)).toEqual([
      '2', '27', '27/1', '27/12/2026', '27/12/2026',
    ]);
  });

  it('reads day/month/year in Portuguese and month/day/year in English', () => {
    expect(parseDate('27/12/2026')).toBe('2026-12-27');
    i18n.changeLanguage('en');
    expect(parseDate('12/27/2026')).toBe('2026-12-27');
  });

  it.each(['31/02/2026', '00/01/2026', '01/13/2026', '29/02/2027', '1/1/2026', '27/12', ''])(
    'rejects "%s"',
    (text) => expect(parseDate(text)).toBeNull(),
  );
});
