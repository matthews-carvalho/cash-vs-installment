import { emptyForm, formOf, isBlank, rateText, type CalcForm } from './form';
import { referenceFor, type ReferenceRates } from './reference-rates';
import { COUNTRY_CODES, investmentsOf } from './tax-rules';
import type { Investment } from './types';
import { validateForm } from './validate';

const RATES: ReferenceRates = {
  SELIC: { percent: 13.65, date: '2026-12-30' },
  SAVINGS: { percent: 8.1, date: '2026-12-28' },
};
const TODAY = '2026-12-31';

const brazil = (investment: Investment, rates = RATES, today = TODAY) =>
  referenceFor('BR', investment, rates, today);

describe('the reference rate of an investment (PRD §5.1.6)', () => {
  it('is the Selic for CDB and Tesouro Direto, and the savings account rate for poupança', () => {
    expect(brazil('TAXED')).toEqual({ code: 'SELIC', isTypical: true, percent: 13.65, date: '2026-12-30' });
    expect(brazil('EXEMPT')).toEqual({ code: 'SAVINGS', isTypical: true, percent: 8.1, date: '2026-12-28' });
  });

  it('only informs for LCI and LCA, which usually earn less than the CDI', () => {
    expect(brazil('LCI_LCA')).toMatchObject({ code: 'SELIC', isTypical: false });
  });

  it('only exists for Brazil', () => {
    const others = COUNTRY_CODES.filter((country) => country !== 'BR');
    expect(others).toHaveLength(10);
    for (const country of others) {
      for (const investment of investmentsOf(country)) {
        expect(referenceFor(country, investment, RATES, TODAY)).toBeNull();
      }
    }
  });

  it('is missing until the device has it, and once it is more than 30 days old', () => {
    expect(brazil('TAXED', {})).toBeNull();
    expect(brazil('EXEMPT', { SELIC: RATES.SELIC })).toBeNull();
    expect(brazil('TAXED', RATES, '2027-01-29')).not.toBeNull();
    expect(brazil('TAXED', RATES, '2027-01-30')).toBeNull();
    expect(brazil('EXEMPT', RATES, '2027-01-28')).toBeNull();
  });
});

describe('the rate field', () => {
  const form = emptyForm({ defaultCurrency: 'BRL', defaultEuroCountry: null, countryDefaults: {} });
  const textFor = (changes: Partial<CalcForm>) => {
    const changed = { ...form, ...changes };
    return rateText(changed, brazil(changed.investment));
  };

  it('shows the reference rate until the user types another', () => {
    expect(textFor({})).toBe('13,65');
    expect(textFor({ investment: 'EXEMPT' })).toBe('8,10');
    expect(textFor({ investment: 'LCI_LCA' })).toBe('');
    expect(textFor({ yearlyRate: '12' })).toBe('12');
    expect(textFor({ investment: 'EXEMPT', yearlyRate: '12' })).toBe('12');
    expect(textFor({ yearlyRate: '' })).toBe(''); // cleared to type another
    expect(rateText(form, null)).toBe('');
  });

  it('does not count as typed', () => {
    expect(isBlank(form)).toBe(true);
    expect(isBlank({ ...form, yearlyRate: '' })).toBe(true);
    expect(isBlank({ ...form, yearlyRate: '12' })).toBe(false);
  });

  it('follows the investment again when a calculation used the reference rate', () => {
    const offers = [{ ...form.offers[0], cashPrice: '100', totalInstallment: '110', numberOfMonths: '5' }];
    const calculationWith = (yearlyRate: string, investment: Investment = 'TAXED') =>
      validateForm({ ...form, offers, investment, yearlyRate }, TODAY).calculation!;

    expect(formOf(calculationWith('13,65'), brazil('TAXED')).yearlyRate).toBeNull();
    expect(formOf(calculationWith('8,1', 'EXEMPT'), brazil('EXEMPT')).yearlyRate).toBeNull();
    expect(formOf(calculationWith('13,9'), brazil('TAXED')).yearlyRate).toBe('13,9');
    expect(formOf(calculationWith('13,65'), null).yearlyRate).toBe('13,65');
    // LCI and LCA have no typical rate, so this one was typed.
    expect(formOf(calculationWith('13,65', 'LCI_LCA'), brazil('LCI_LCA')).yearlyRate).toBe('13,65');
  });
});
