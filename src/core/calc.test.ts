import { calculate } from './calc';
import type { CalcInput } from './types';

describe('calculate (PRD §5.2)', () => {
  it('matches the validated reference trace (Pay Cash)', () => {
    const input: CalcInput = {
      cashPrice: 2000,
      totalInstallment: 2400,
      numberOfMonths: 10,
      yearlyInterestRate: 0.12,
    };
    const r = calculate(input);

    expect(r.extraCost).toBeCloseTo(400, 6);
    expect(r.monthlyInstallment).toBeCloseTo(240, 6);
    expect(r.implicitYearlyInterest).toBeCloseTo(0.244565, 5);
    expect(r.coefficient).toBeCloseTo(1.009489, 5);
    expect(r.finalInvested).toBeCloseTo(132.59, 2);
    expect(r.netAdvantage).toBeCloseTo(-267.41, 2);
    expect(r.decision).toBe('CASH');
  });

  it('recommends installments when the invested return beats the implicit cost', () => {
    const r = calculate({
      cashPrice: 1000,
      totalInstallment: 1010,
      numberOfMonths: 12,
      yearlyInterestRate: 0.3,
    });
    expect(r.netAdvantage).toBeCloseTo(160.6961, 3);
    expect(r.decision).toBe('INSTALLMENTS');
  });

  it('produces the worked-example figures used on the About screen', () => {
    const r = calculate({
      cashPrice: 2500,
      totalInstallment: 3000,
      numberOfMonths: 12,
      yearlyInterestRate: 0.1475,
    });
    expect(r.extraCost).toBeCloseTo(500, 6);
    expect(r.implicitMonthlyInterest).toBeCloseTo(0.015309, 5);
    expect(r.implicitYearlyInterest).toBeCloseTo(0.2, 4); // exactly 20%
    expect(r.monthlyInstallment).toBeCloseTo(250, 6);
    expect(r.currentMonthlyInterest).toBeCloseTo(0.011531, 5);
    expect(r.decision).toBe('CASH');
  });

  it('builds an amortization row per month with a constant coefficient', () => {
    const r = calculate({
      cashPrice: 2000,
      totalInstallment: 2400,
      numberOfMonths: 10,
      yearlyInterestRate: 0.12,
    });
    expect(r.amortization).toHaveLength(10);
    expect(r.amortization[0].month).toBe(1);
    expect(r.amortization[0].totalInvested).toBeCloseTo(2400, 6); // month 1 = total
    const coefficients = new Set(r.amortization.map((row) => row.coefficient));
    expect(coefficients.size).toBe(1);
    // compoundInterest = totalInvested * coefficient
    r.amortization.forEach((row) => {
      expect(row.compoundInterest).toBeCloseTo(row.totalInvested * row.coefficient, 6);
    });
  });

  it('computes the isNegative flag as (totalInvested < 0) for every row', () => {
    // With monthly = total/months and a non-negative rate the balance never goes
    // below zero during the term, so the defensive red-highlight flag stays false —
    // but the flag must still mirror the sign of the balance exactly.
    const r = calculate({
      cashPrice: 1000,
      totalInstallment: 1200,
      numberOfMonths: 24,
      yearlyInterestRate: 0.01,
    });
    r.amortization.forEach((row) => {
      expect(row.isNegative).toBe(row.totalInvested < 0);
    });
    expect(r.amortization.every((row) => !row.isNegative)).toBe(true);
  });

  it('handles the boundary months: minimum (2) and maximum (360)', () => {
    expect(() => calculate({ cashPrice: 1000, totalInstallment: 1100, numberOfMonths: 2, yearlyInterestRate: 0.1 })).not.toThrow();
    const max = calculate({ cashPrice: 1000, totalInstallment: 2000, numberOfMonths: 360, yearlyInterestRate: 0.1 });
    expect(max.amortization).toHaveLength(360);
    expect(Number.isFinite(max.netAdvantage)).toBe(true);
  });
});
