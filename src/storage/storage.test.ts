import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Calculation, Offer } from '@/core/types';
import {
  clearHistory,
  deleteCalculation,
  findCalculation,
  loadCurrent,
  loadHistory,
  newId,
  saveCalculation,
  saveCurrent,
} from './repository';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AppSettings } from './settings';

const offer = (cashPrice: number, totalInstallment: number, numberOfMonths: number): Offer => ({
  store: null,
  cashPrice,
  totalInstallment,
  numberOfMonths,
  downPayment: 0,
  firstPaymentAtPurchase: false,
});

const CALCULATION: Calculation = {
  calculatedOn: '2026-12-27',
  currency: 'BRL',
  country: 'BR',
  yearlyInterestRate: 0.1475,
  investment: 'TAXED',
  taxAnswers: {},
  offers: [offer(1808.04, 1903.2, 12)],
};

const store = (value: unknown, key = 'cvi:history') =>
  AsyncStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));

beforeEach(() => AsyncStorage.clear());

describe('history', () => {
  it('saves the key figures of a single calculation', async () => {
    const saved = await saveCalculation(CALCULATION, 'TV');
    expect(saved).toMatchObject({ ...CALCULATION, name: 'TV', decision: 'INSTALLMENTS', isNearTie: true, bestOffer: null, savings: null });
    expect(saved.netAdvantage).toBeCloseTo(16.69, 2);
    expect(saved.incomeTaxPaid).toBeCloseTo(30.54, 2);
    expect(saved.breakEvenRate).toBeCloseTo(0.1258, 4);
    expect(await findCalculation(saved.id)).toEqual(saved);
  });

  it('saves the best offer of a comparison', async () => {
    const saved = await saveCalculation({ ...CALCULATION, offers: [offer(854.91, 899.9, 7), offer(930.57, 930.6, 18)] }, 'TV');
    expect(saved).toMatchObject({ decision: 'INSTALLMENTS', bestOffer: 1, isNearTie: true, netAdvantage: null, incomeTaxPaid: null, breakEvenRate: null });
    expect(saved.savings).toBeCloseTo(3.04, 2);
  });

  it('saves and reads comparisons of any number of offers', async () => {
    const offers = [offer(854.91, 899.9, 7), offer(930.57, 930.6, 18), offer(849, 989, 10), offer(899, 950, 10)];
    const saved = await saveCalculation({ ...CALCULATION, offers }, 'four');
    expect(saved).toMatchObject({ decision: 'CASH', bestOffer: 2, isNearTie: true });
    expect(saved.savings).toBeCloseTo(2.87, 2);
    const many = Array.from({ length: 60 }, (_, i) => offer(900 + i, 950 + i, 10));
    expect((await saveCalculation({ ...CALCULATION, offers: many }, 'many')).bestOffer).toBe(0);
    const tied = [...offers, offer(849, 900, 5)];
    expect((await saveCalculation({ ...CALCULATION, offers: tied }, 'tied')).bestOffer).toBeNull();
    expect((await loadHistory()).map((entry) => entry.offers.length).sort((a, b) => a - b)).toEqual([4, 5, 60]);
  });

  it('keeps every entry when saving and deleting at the same time, newest first', async () => {
    const first = await saveCalculation(CALCULATION, 'first');
    await Promise.all([saveCalculation(CALCULATION, 'second'), saveCalculation(CALCULATION, 'third'), deleteCalculation(first.id)]);
    expect((await loadHistory()).map((entry) => entry.name).sort()).toEqual(['second', 'third']);
    await clearHistory();
    expect(await loadHistory()).toEqual([]);
  });

  it('updates a saved calculation, which becomes the newest', async () => {
    const tv = await saveCalculation(CALCULATION, 'TV');
    await saveCalculation(CALCULATION, 'Geladeira');
    const offers = [offer(854.91, 899.9, 7), offer(930.57, 930.6, 18)];
    const updated = await saveCalculation({ ...CALCULATION, offers }, 'TV', tv.id);
    expect(updated).toMatchObject({ id: tv.id, name: 'TV', bestOffer: 1, netAdvantage: null });
    expect(updated.savedAt >= tv.savedAt).toBe(true);
    expect((await loadHistory()).map((entry) => entry.name)).toEqual(['TV', 'Geladeira']);
    expect(await findCalculation(tv.id)).toEqual(updated);
  });

  it('keeps the old version when an update fails', async () => {
    const tv = await saveCalculation(CALCULATION, 'TV');
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('quota'));
    await expect(saveCalculation({ ...CALCULATION, yearlyInterestRate: 0 }, 'TV', tv.id)).rejects.toThrow('quota');
    expect(await loadHistory()).toEqual([tv]);
  });

  it('gives each calculation a different UUID', () => {
    const ids = Array.from({ length: 200 }, newId);
    expect(new Set(ids).size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  });

  it('reports a failed save and keeps working after it', async () => {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('quota'));
    await expect(saveCalculation(CALCULATION, 'lost')).rejects.toThrow('quota');
    await saveCalculation(CALCULATION, 'kept');
    expect((await loadHistory()).map((entry) => entry.name)).toEqual(['kept']);
  });

  it('never replaces the history after a failed read', async () => {
    await saveCalculation(CALCULATION, 'old');
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('busy'));
    expect(await loadHistory()).toEqual([]);
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('busy'));
    await expect(saveCalculation(CALCULATION, 'new')).rejects.toThrow('busy');
    expect((await loadHistory()).map((entry) => entry.name)).toEqual(['old']);
  });

  it.each(['not json', '{}', 'null', '42'])('recovers from corrupt data: %s', async (raw) => {
    await store(raw);
    expect(await loadHistory()).toEqual([]);
    await saveCalculation(CALCULATION, 'after');
    expect(await loadHistory()).toHaveLength(1);
  });

  it('skips only the corrupt entries', async () => {
    const good = await saveCalculation(CALCULATION, 'good');
    const change = (patch: object) => ({ ...good, id: 'bad', ...patch });
    await store([
      good,
      null,
      7,
      change({ offers: [] }),
      change({ offers: [{ ...good.offers[0], numberOfMonths: 1e9 }] }),
      change({ offers: [{ ...good.offers[0], cashPrice: null }] }),
      change({ country: 'US' }),
      change({ country: 'toString' }),
      change({ yearlyInterestRate: '0.1' }),
      change({ netAdvantage: null, bestOffer: 1 }),
      change({ savedAt: 'yesterday' }),
      change({ currency: 'EUR', country: 'OTHER_EURO', investment: 'TAXED', taxAnswers: {} }),
    ]);
    expect(await loadHistory()).toEqual([good]);
  });

  it('migrates entries from before v1.5 and recalculates them without tax', async () => {
    const old = {
      id: 'old', name: 'Geladeira', savedAt: '2026-06-10T15:00:00.000Z', currency: 'BRL', cashPrice: 1808.04,
      totalInstallment: 1903.2, numberOfMonths: 12, yearlyInterestRate: 0.1475, decision: 'INSTALLMENTS', netAdvantage: 60.09,
    };
    await store([old, { ...old, id: 'euro', currency: 'EUR' }]);
    const [brl, eur] = await loadHistory();
    expect(brl).toMatchObject({ id: 'old', name: 'Geladeira', savedAt: old.savedAt, country: 'BR', investment: 'EXEMPT', calculatedOn: '2026-06-10' });
    expect(brl.netAdvantage).toBeCloseTo(46.06, 2); // reference case 1, not the old 60.09
    expect(eur).toMatchObject({ country: 'OTHER_EURO', taxAnswers: { customRate: 0 } });
    expect(eur.netAdvantage).toBeCloseTo(46.06, 2);
  });
});

it('keeps the current calculation, and ignores a corrupt one', async () => {
  expect(await loadCurrent()).toBeNull();
  const current = { id: 'tv', calculation: CALCULATION };
  await saveCurrent(current);
  expect(await loadCurrent()).toEqual(current);
  const { calculation } = current;
  for (const corrupt of ['not json', 7, calculation, { calculation }, { id: 'tv' }, { id: 'tv', calculation: { ...calculation, offers: 'x' } }]) {
    await store(corrupt, 'cvi:current');
    expect(await loadCurrent()).toBeNull();
  }
});

describe('settings', () => {
  it('loads what was saved', async () => {
    const settings: AppSettings = {
      themePreference: 'dark',
      defaultCurrency: 'BRL',
      defaultEuroCountry: 'IT',
      countryDefaults: {
        IT: { investment: 'GOV_BOND', firstPaymentAtPurchase: true, taxAnswers: {} },
        GB: { investment: 'TAXED', firstPaymentAtPurchase: false, taxAnswers: { incomeBand: 'HIGHER', allowanceLeft: 0 } },
      },
    };
    await saveSettings(settings);
    expect(await loadSettings()).toEqual(settings);
  });

  it('loads settings from before v1.5, but not a currency that is no longer offered', async () => {
    await store({ themePreference: 'dark', defaultCurrency: 'USD' }, 'cvi:settings');
    expect(await loadSettings()).toEqual({ ...DEFAULT_SETTINGS, themePreference: 'dark', defaultCurrency: 'BRL' });
  });

  it.each([
    'not json',
    '[]',
    '"text"',
    JSON.stringify({ themePreference: 'blue', defaultCurrency: 'JPY', defaultEuroCountry: 'BR', countryDefaults: { BR: { investment: 'GOV_BOND' }, US: 3 } }),
    JSON.stringify({ countryDefaults: { DE: { investment: 'TAXED', firstPaymentAtPurchase: false, taxAnswers: { allowanceLeft: 'many' } } } }),
  ])('recovers from corrupt settings: %s', async (raw) => {
    await store(raw, 'cvi:settings');
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
