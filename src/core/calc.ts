/**
 * Pure calculation engine — implements the model defined in PRD §5.2 exactly.
 *
 * This module has no React Native dependencies so it can be unit-tested directly
 * and reused both by the live calculator and by the About-screen worked example.
 */

import type { CalcInput, CalcResult, AmortizationRow, Decision } from './types';

export function calculate(input: CalcInput): CalcResult {
  const { cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate } = input;

  const extraCost = totalInstallment - cashPrice;
  const implicitMonthlyInterest = Math.pow(totalInstallment / cashPrice, 1 / numberOfMonths) - 1;
  const implicitYearlyInterest = Math.pow(1 + implicitMonthlyInterest, 12) - 1;
  const monthlyInstallment = totalInstallment / numberOfMonths;
  const currentMonthlyInterest = Math.pow(1 + yearlyInterestRate, 1 / 12) - 1;
  const coefficient = currentMonthlyInterest + 1; // constant for all months

  const amortization: AmortizationRow[] = [];
  let invested = totalInstallment; // Total Invested at month 1

  for (let month = 1; month <= numberOfMonths; month++) {
    const compoundInterest = invested * coefficient;
    const payment = monthlyInstallment;
    amortization.push({
      month,
      totalInvested: invested,
      coefficient,
      compoundInterest,
      payment,
      isNegative: invested < 0,
    });
    invested = compoundInterest - payment; // Total Invested at month N+1
  }

  const finalInvested = invested; // Total Invested at month (numberOfMonths + 1)
  const netAdvantage = finalInvested - extraCost;
  const decision: Decision = netAdvantage > 0 ? 'INSTALLMENTS' : 'CASH';

  return {
    extraCost,
    implicitMonthlyInterest,
    implicitYearlyInterest,
    monthlyInstallment,
    currentMonthlyInterest,
    coefficient,
    amortization,
    finalInvested,
    netAdvantage,
    decision,
  };
}
