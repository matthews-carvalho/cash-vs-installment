import AsyncStorage from '@react-native-async-storage/async-storage';

import { SAVINGS, answer, answers, mockCentralBank, offline } from '../../jest/central-bank';
import { loadReferenceRates, refreshReferenceRates } from './reference-rates';

const RATES = {
  SELIC: { percent: 13.65, date: '2026-12-30', checkedOn: '2026-12-30' },
  SAVINGS: { percent: 8.05, date: '2026-12-28', checkedOn: '2026-12-30' },
};

const setNow = (day: number, month = 12, year = 2026) =>
  jest.setSystemTime(new Date(year, month - 1, day, 20, 30));
const requests = () => jest.mocked(fetch).mock.calls.map(([url]) => url);

beforeAll(() => jest.useFakeTimers({ doNotFake: ['setTimeout', 'setImmediate', 'queueMicrotask', 'nextTick'] }));
afterAll(() => jest.useRealTimers());
beforeEach(async () => {
  await AsyncStorage.clear();
  setNow(30);
  mockCentralBank();
});

it('gets the Selic and the average savings rate, and keeps them on the device', async () => {
  expect(await loadReferenceRates()).toEqual({});
  expect(await refreshReferenceRates()).toEqual(RATES);
  expect(await loadReferenceRates()).toEqual(RATES);
});

it('asks only for the last 30 days of the two series, and sends nothing else', async () => {
  await refreshReferenceRates();
  expect(requests()).toEqual([
    'https://api.bcb.gov.br/dados/serie/bcdata.sgs.1178/dados?formato=json&dataInicial=30/11/2026&dataFinal=30/12/2026',
    'https://api.bcb.gov.br/dados/serie/bcdata.sgs.195/dados?formato=json&dataInicial=30/11/2026&dataFinal=30/12/2026',
  ]);
  for (const [, options] of jest.mocked(fetch).mock.calls) {
    expect(options).toEqual({ credentials: 'omit', signal: expect.any(AbortSignal) });
  }
});

it.each([false, true])('uses the newest Selic, whatever the order (reversed: %s)', async (reversed) => {
  const values = [
    { data: '30/11/2026', valor: '14.90' },
    { data: '09/12/2026', valor: '14.90' },
    { data: '10/12/2026', valor: '13.65' },
  ];
  mockCentralBank({ selic: () => answer(reversed ? values.reverse() : values) });
  expect((await refreshReferenceRates()).SELIC).toMatchObject({ percent: 13.65, date: '2026-12-10' });
});

it('asks at most once a day, and once for calls at the same time', async () => {
  await Promise.all([refreshReferenceRates(), refreshReferenceRates()]);
  await refreshReferenceRates();
  expect(requests()).toHaveLength(2);
  setNow(31);
  const { SELIC } = await refreshReferenceRates();
  expect(SELIC?.date).toBe('2026-12-31');
  // A repeated address could get an empty answer.
  expect(new Set(requests()).size).toBe(4);
});

it('uses the rates on the device without a connection, and asks again the same day', async () => {
  await refreshReferenceRates();
  setNow(2, 1, 2027);
  mockCentralBank({ selic: offline, savings: offline });
  expect(await refreshReferenceRates()).toEqual(RATES);
  expect(await loadReferenceRates()).toEqual(RATES);
  mockCentralBank();
  expect((await refreshReferenceRates()).SELIC?.date).toBe('2027-01-02');
});

it('updates one rate when the other fails, and only asks again for that one', async () => {
  await refreshReferenceRates();
  setNow(31);
  const SELIC = { percent: 13.65, date: '2026-12-31', checkedOn: '2026-12-31' };
  mockCentralBank({ savings: offline });
  expect(await refreshReferenceRates()).toEqual({ SELIC, SAVINGS: RATES.SAVINGS });
  mockCentralBank();
  expect(await refreshReferenceRates()).toEqual({
    SELIC,
    SAVINGS: { percent: 8.05, date: '2026-12-29', checkedOn: '2026-12-31' },
  });
  expect(requests()).toEqual([expect.stringContaining('.195/')]);
});

const value = (valor: unknown, data: unknown = '30/12/2026') => answer([{ data, valor }]);
it.each<[string, () => unknown]>([
  ['an error', () => answer({ erro: { statusCode: 404 } }, 404)],
  ['the empty answer to "only if it changed"', () => answer('', 304)],
  ['a page instead of data', () => answer('<html>Manutenção</html>')],
  ['an object', () => answer({ data: '30/12/2026', valor: '13.65' })],
  ['nothing', () => answer(null)],
  ['no values', () => answer([])],
  ['an empty entry', () => answer([null])],
  ['an empty value', () => value('')],
  ['a missing value', () => value(null)],
  ['another number format', () => value('13,65')],
  ['a negative rate', () => value('-13.65')],
  ['a rate of zero', () => value('0.00')],
  ['a rate too high to be right', () => value('1365')],
  ['another date format', () => value('13.65', '2026-12-30')],
  ['a day that does not exist', () => value('13.65', '30/13/2026')],
])('ignores %s', async (_, selic) => {
  mockCentralBank({ selic });
  expect(await refreshReferenceRates()).toEqual({ SAVINGS: RATES.SAVINGS });
  expect(await loadReferenceRates()).toEqual({ SAVINGS: RATES.SAVINGS });
});

it('ignores the savings rate if any of its values is wrong', async () => {
  const savings = () => answer([...SAVINGS.slice(1).map((valor) => ({ data: '28/12/2026', valor })), { data: '01/12/2026', valor: '' }]);
  mockCentralBank({ savings });
  expect(await refreshReferenceRates()).toEqual({ SELIC: RATES.SELIC });
});

it.each([
  'not json',
  '7',
  '{}',
  'null',
  '{"SELIC":7,"SAVINGS":null}',
  '{"SELIC":{"percent":"13","date":"2026-12-30"},"SAVINGS":{"percent":8.05,"date":"x"}}',
])('recovers from corrupt data: %s', async (raw) => {
  await AsyncStorage.setItem('cvi:reference-rates', raw);
  expect(await loadReferenceRates()).toEqual({});
  expect(await refreshReferenceRates()).toEqual(RATES);
});

it('does not lose the rates on the device after a failed read without a connection', async () => {
  await refreshReferenceRates();
  setNow(31);
  mockCentralBank({ selic: offline, savings: offline });
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('busy'));
  expect(await refreshReferenceRates()).toEqual({});
  expect(await loadReferenceRates()).toEqual(RATES);
});

it('works when the device cannot store them', async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('quota'));
  expect(await refreshReferenceRates()).toEqual(RATES);
});
