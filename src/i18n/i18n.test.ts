import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

import { referenceFor } from '@/core/reference-rates';
import { COUNTRIES, COUNTRY_CODES, investmentsOf } from '@/core/tax-rules';
import { CURRENCY_CODES } from '@/utils/currencies';
import en from './locales/en.json';
import ptBR from './locales/pt-BR.json';

function flatten(bundle: object, prefix = ''): Record<string, string> {
  return Object.assign(
    {},
    ...Object.entries(bundle).map(([key, value]) =>
      typeof value === 'string' ? { [prefix + key]: value } : flatten(value, `${prefix}${key}.`),
    ),
  );
}

const portuguese = flatten(ptBR);
const english = flatten(en);
const placeholders = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((file) => {
    const path = join(directory, file.name);
    if (file.isDirectory()) return sources(path);
    return /\.tsx?$/.test(path) && !path.includes('.test.') ? [readFileSync(path, 'utf8')] : [];
  });
}
const code = sources(join(__dirname, '..')).join('\n');

it('both languages have the same keys and placeholders', () => {
  expect(Object.keys(english).sort()).toEqual(Object.keys(portuguese).sort());
  for (const key of Object.keys(portuguese)) {
    expect([key, placeholders(english[key])]).toEqual([key, placeholders(portuguese[key])]);
  }
});

it('every key used in the code exists', () => {
  const used = [...code.matchAll(/\bt\(\s*'([\w.-]+)'/g)].map((match) => match[1]);
  expect(used.length).toBeGreaterThan(50);
  expect(used.filter((key) => !(key in portuguese))).toEqual([]);
});

it('every key is used', () => {
  // Keys built from a code, e.g. t(`countries.${country}`), are checked below.
  const dynamic = /^(countries|investments|investmentHints|input\.(errors|rateHints|reference|useReference|incomeBands|allowanceLeft|firstPaymentSummary)|results\.col\w+)\b/;
  const unused = Object.keys(portuguese).filter((key) => !dynamic.test(key) && !code.includes(key));
  expect(unused).toEqual([]);
});

it('every country, investment, currency, reference rate and validation error has a text', () => {
  const errors = [...code.matchAll(/^ {2}\| '(\w+)'/gm)].map((match) => match[1]);
  const rate = { percent: 1, date: '2026-12-30' };
  const references = COUNTRY_CODES.flatMap((country) =>
    investmentsOf(country).flatMap(
      (investment) => referenceFor(country, investment, { SELIC: rate, SAVINGS: rate }, rate.date) ?? [],
    ),
  );
  const keys = [
    ...COUNTRY_CODES.map((country) => `countries.${country}`),
    ...COUNTRY_CODES.flatMap((country) =>
      investmentsOf(country).map((investment) => `investments.${country}.${investment}`),
    ),
    ...COUNTRY_CODES.filter((country) =>
      COUNTRIES[country].investments.some((i) => i.questions?.includes('allowanceLeft')),
    ).map((country) => `input.allowanceLeft.${country}`),
    ...CURRENCY_CODES.map((currency) => `input.rateHints.${currency}`),
    ...references.flatMap(({ code }) => [`input.reference.${code}`, `input.useReference.${code}`]),
    ...errors.filter((key) => /[a-z]/.test(key)).map((key) => `input.errors.${key}`),
  ];
  expect(keys).toEqual(
    expect.arrayContaining(['input.errors.downPaymentRange', 'input.reference.SAVINGS']),
  );
  expect(keys.filter((key) => !(key in portuguese))).toEqual([]);
});
