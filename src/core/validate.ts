import { parseDecimal, parseInteger } from '@/utils/parse';
import type { CalcInput } from './types';

export interface RawForm {
  cashPrice: string;
  totalInstallment: string;
  numberOfMonths: string;
  /** Yearly rate as typed by the user, e.g. "14.75" (percent). */
  yearlyRate: string;
}

/** Error values are i18n keys under `input.errors`. */
export type FieldErrors = Partial<Record<keyof RawForm, string>>;

export const MIN_MONTHS = 2;
export const MAX_MONTHS = 360;

export function validateForm(form: RawForm): { input?: CalcInput; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const cashPrice = requirePositive(form.cashPrice, errors, 'cashPrice');
  const totalInstallment = requirePositive(form.totalInstallment, errors, 'totalInstallment');

  let numberOfMonths: number | null = null;
  if (isBlank(form.numberOfMonths)) {
    errors.numberOfMonths = 'required';
  } else {
    const months = parseInteger(form.numberOfMonths);
    if (months == null) {
      errors.numberOfMonths = 'invalidNumber';
    } else if (months < MIN_MONTHS || months > MAX_MONTHS) {
      errors.numberOfMonths = 'monthsRange';
    } else {
      numberOfMonths = months;
    }
  }

  let yearlyInterestRate: number | null = null;
  if (isBlank(form.yearlyRate)) {
    errors.yearlyRate = 'required';
  } else {
    const pct = parseDecimal(form.yearlyRate);
    if (pct == null) {
      errors.yearlyRate = 'invalidNumber';
    } else if (pct < 0) {
      errors.yearlyRate = 'positive';
    } else {
      yearlyInterestRate = pct / 100;
    }
  }

  if (
    Object.keys(errors).length === 0 &&
    cashPrice != null &&
    totalInstallment != null &&
    numberOfMonths != null &&
    yearlyInterestRate != null
  ) {
    return { input: { cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate }, errors };
  }
  return { errors };
}

function requirePositive(raw: string, errors: FieldErrors, field: keyof RawForm): number | null {
  if (isBlank(raw)) {
    errors[field] = 'required';
    return null;
  }
  const value = parseDecimal(raw);
  if (value == null) {
    errors[field] = 'invalidNumber';
    return null;
  }
  if (value <= 0) {
    errors[field] = 'positive';
    return null;
  }
  return value;
}

function isBlank(value: string): boolean {
  return value == null || value.trim() === '';
}
