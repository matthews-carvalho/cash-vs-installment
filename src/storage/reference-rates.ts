import AsyncStorage from '@react-native-async-storage/async-storage';

import { yearlyFromMonthly } from '@/core/calc';
import type { ReferenceRate, ReferenceRates } from '@/core/reference-rates';
import { today } from '@/utils/date';

/**
 * The reference rates (PRD §5.1.6): from the Central Bank of Brazil, with a copy on the device for
 * when there is no connection. This is the only thing the app uses the internet for. The requests
 * say nothing about the user or the calculations (NFR-03).
 */

const RATES_KEY = 'cvi:reference-rates';

const lastValues = (series: number, count: number) =>
  `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${series}/dados/ultimos/${count}?formato=json`;

const TIMEOUT = 15_000;

interface StoredRates {
  /** The day (YYYY-MM-DD) when every rate was last updated. */
  checkedOn: string | null;
  rates: ReferenceRates;
}

/** The rates on the device. */
export async function loadReferenceRates(): Promise<ReferenceRates> {
  return (await read()).rates;
}

let refreshing: Promise<ReferenceRates> | null = null;

/** Updates the rates, at most once a day. Without a connection, gives the ones on the device. */
export function refreshReferenceRates(): Promise<ReferenceRates> {
  refreshing ??= refresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function refresh(): Promise<ReferenceRates> {
  const stored = await read();
  const day = today();
  if (stored.checkedOn === day) return stored.rates;

  const [selic, savings] = await Promise.allSettled([fetchSelic(), fetchSavings()]);
  const updated: ReferenceRates = {
    ...(selic.status === 'fulfilled' && { SELIC: selic.value }),
    ...(savings.status === 'fulfilled' && { SAVINGS: savings.value }),
  };
  const count = Object.keys(updated).length;
  const rates = { ...stored.rates, ...updated };
  if (count > 0) await write({ checkedOn: count === 2 ? day : null, rates });
  return rates;
}

/** Effective Selic, already a yearly rate over 252 business days. */
async function fetchSelic(): Promise<ReferenceRate> {
  const [last] = await fetchSeries(lastValues(1178, 1));
  return toRate(last.value, last.date);
}

/**
 * Savings account. Each value is what a deposit made on that day earns in a month. It depends on
 * the business days of that month, so a single one can be almost one point a year off.
 */
async function fetchSavings(): Promise<ReferenceRate> {
  const values = await fetchSeries(lastValues(195, 20)); // the most it gives at once
  const monthly = values.reduce((sum, { value }) => sum + value, 0) / values.length;
  return toRate(yearlyFromMonthly(monthly / 100) * 100, values[0].date);
}

interface SeriesValue {
  date: string;
  /** In percent. */
  value: number;
}

/** The values of a series, newest first. */
async function fetchSeries(url: string): Promise<SeriesValue[]> {
  const response = await fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const values: unknown = await response.json();
  if (!Array.isArray(values) || values.length === 0) throw new Error(`${url} has no values`);
  // Some series come from oldest to newest and others the other way around.
  return values.map(readValue).sort((a, b) => b.date.localeCompare(a.date));
}

/** Reads an entry like `{ "data": "30/12/2026", "valor": "13.65" }`. */
function readValue(entry: { data?: unknown; valor?: unknown } | null): SeriesValue {
  const date = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(entry?.data));
  const value = /^\d+(\.\d+)?$/.exec(String(entry?.valor));
  if (!date || !value) throw new Error(`Unexpected value: ${JSON.stringify(entry)}`);
  return { date: `${date[3]}-${date[2]}-${date[1]}`, value: Number(value[0]) };
}

/** A wrong rate that nobody typed would be worse than none, so anything odd is an error. */
function toRate(percent: number, date: string): ReferenceRate {
  const rate = { percent: Number(percent.toFixed(2)), date };
  if (!isRate(rate)) throw new Error(`Unexpected rate: ${JSON.stringify(rate)}`);
  return rate;
}

function isRate(value: any): value is ReferenceRate {
  return (
    typeof value?.percent === 'number' &&
    value.percent > 0 &&
    value.percent < 100 &&
    typeof value.date === 'string' &&
    !Number.isNaN(Date.parse(value.date))
  );
}

/** Missing or corrupt data counts as no rates (NFR-10). */
async function read(): Promise<StoredRates> {
  try {
    const stored = JSON.parse((await AsyncStorage.getItem(RATES_KEY)) ?? 'null');
    const { SELIC, SAVINGS } = stored?.rates ?? {};
    const rates: ReferenceRates = {
      ...(isRate(SELIC) && { SELIC }),
      ...(isRate(SAVINGS) && { SAVINGS }),
    };
    const isComplete = Object.keys(rates).length === 2;
    return { checkedOn: isComplete ? stored.checkedOn : null, rates };
  } catch {
    return { checkedOn: null, rates: {} };
  }
}

async function write(stored: StoredRates): Promise<void> {
  try {
    await AsyncStorage.setItem(RATES_KEY, JSON.stringify(stored));
  } catch {
    // The app still has them until it closes, and asks for them again next time.
  }
}
