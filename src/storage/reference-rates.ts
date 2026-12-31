import AsyncStorage from '@react-native-async-storage/async-storage';

import { yearlyFromMonthly } from '@/core/calc';
import {
  MAX_AGE_IN_DAYS,
  type ReferenceCode,
  type ReferenceRate,
  type ReferenceRates,
} from '@/core/reference-rates';
import { daysBefore, today } from '@/utils/date';

/**
 * The reference rates (PRD §5.1.6): from the Central Bank of Brazil, with a copy on the device for
 * when there is no connection. This is the only thing the app uses the internet for. The requests
 * say nothing about the user or the calculations (NFR-03).
 */

const RATES_KEY = 'cvi:reference-rates';

const TIMEOUT = 15_000;

interface SeriesValue {
  date: string;
  /** In percent. */
  value: number;
}

interface Source {
  /** Its number at the Central Bank. */
  series: number;
  /** The yearly rate, in percent, that the values of the last days give. Newest first. */
  rateOf: (values: SeriesValue[]) => number;
}

const SOURCES: Record<ReferenceCode, Source> = {
  // Effective Selic, already a yearly rate over 252 business days.
  SELIC: { series: 1178, rateOf: ([last]) => last.value },
  // Savings account. Each value is what a deposit made on that day earns in a month. It depends on
  // the business days of that month, so a single one can be almost one point a year off.
  SAVINGS: {
    series: 195,
    rateOf: (values) => {
      const monthly = values.reduce((sum, { value }) => sum + value, 0) / values.length;
      return yearlyFromMonthly(monthly / 100) * 100;
    },
  },
};
const CODES = Object.keys(SOURCES) as ReferenceCode[];

interface StoredRate extends ReferenceRate {
  /** The day (YYYY-MM-DD) when the app got it. */
  checkedOn: string;
}
type StoredRates = Partial<Record<ReferenceCode, StoredRate>>;

/** The rates on the device. */
export const loadReferenceRates = (): Promise<ReferenceRates> => read();

let refreshing: Promise<ReferenceRates> | null = null;

/** Updates each rate at most once a day. Without a connection, gives the ones on the device. */
export function refreshReferenceRates(): Promise<ReferenceRates> {
  refreshing ??= refresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function refresh(): Promise<ReferenceRates> {
  const rates = await read();
  const day = today();
  let hasNews = false;
  const update = async (code: ReferenceCode) => {
    try {
      rates[code] = { ...(await fetchRate(SOURCES[code], day)), checkedOn: day };
      hasNews = true;
    } catch {
      // The rate on the device stays, and the app asks again the next time it opens.
    }
  };
  await Promise.all(CODES.filter((code) => rates[code]?.checkedOn !== day).map(update));
  if (hasNews) await write(rates);
  return rates;
}

/**
 * The values of the last days, which makes the address a new one every day. To an address they
 * know, phones and browsers add "only if it changed", and the service answers with an empty "304
 * Not Modified". Its popular addresses have been seen giving that to everybody for some minutes.
 */
const addressOf = (series: number, day: string) =>
  `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${series}/dados?formato=json` +
  `&dataInicial=${dayFirst(daysBefore(day, MAX_AGE_IN_DAYS))}&dataFinal=${dayFirst(day)}`;

const dayFirst = (isoDate: string) => isoDate.split('-').reverse().join('/');

async function fetchRate({ series, rateOf }: Source, day: string): Promise<ReferenceRate> {
  const response = await fetch(addressOf(series, day), {
    credentials: 'omit',
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`Series ${series} answered ${response.status}`);
  const answer: unknown = await response.json();
  if (!Array.isArray(answer) || answer.length === 0) throw new Error(`Series ${series} is empty`);
  // Some series come from oldest to newest and others the other way around.
  const values = answer.map(readValue).sort((a, b) => b.date.localeCompare(a.date));
  const rate = { percent: Number(rateOf(values).toFixed(2)), date: values[0].date };
  // A wrong rate that nobody typed would be worse than none.
  if (!isRate(rate)) throw new Error(`Unexpected rate: ${JSON.stringify(rate)}`);
  return rate;
}

/** Reads an entry like `{ "data": "30/12/2026", "valor": "13.65" }`. */
function readValue(entry: { data?: unknown; valor?: unknown } | null): SeriesValue {
  const date = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(entry?.data));
  const value = /^\d+(\.\d+)?$/.exec(String(entry?.valor));
  if (!date || !value) throw new Error(`Unexpected value: ${JSON.stringify(entry)}`);
  return { date: `${date[3]}-${date[2]}-${date[1]}`, value: Number(value[0]) };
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
    const stored = JSON.parse((await AsyncStorage.getItem(RATES_KEY)) ?? '{}');
    const valid = CODES.filter((code) => isRate(stored[code]));
    return Object.fromEntries(valid.map((code) => [code, stored[code]]));
  } catch {
    return {};
  }
}

async function write(rates: StoredRates): Promise<void> {
  try {
    await AsyncStorage.setItem(RATES_KEY, JSON.stringify(rates));
  } catch {
    // The app still has them until it closes, and asks for them again next time.
  }
}
