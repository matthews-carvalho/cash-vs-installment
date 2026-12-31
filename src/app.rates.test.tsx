import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import type { Calculation } from '@/core/types';
import { saveCalculation } from '@/storage/repository';
import { formatDate } from '@/utils/format';
import { answer, daysAgo, mockCentralBank, offline } from '../jest/central-bank';

/** The rate that the app fills in by itself (PRD §5.1.6), through the real screens. */

jest.setTimeout(30_000); // the first render loads the whole app

const RATE = 'Rendimento anual do seu investimento';
const SELIC_HINT = `Selic efetiva de ${daysAgo(0)}, segundo o Banco Central. O CDI é praticamente igual. Se o seu investimento rende outra taxa, digite-a aqui.`;

const press = async (role: 'button' | 'radio', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const type = async (label: string, text: string) => {
  const field = await screen.findByLabelText(label);
  await fireEvent(field, 'focus');
  await fireEvent.changeText(field, text);
  await fireEvent(field, 'blur');
};
const goTo = (path: '/' | '/history') => act(() => router.navigate(path));
const rate = () => screen.getByLabelText(RATE).props.value;

const typeCase2 = async () => {
  await type('Preço à vista', '1808,04');
  await type('Total parcelado', '1903,20');
  await type('Número de parcelas', '12');
};

const openApp = async () => {
  await renderRouter('./src/app', { initialUrl: '/' });
  await screen.findByLabelText(RATE);
};

const store = (percent: number, date: string) =>
  AsyncStorage.setItem(
    'cvi:reference-rates',
    JSON.stringify({ SELIC: { percent, date, checkedOn: date } }),
  );
const isoDaysAgo = (days: number) => daysAgo(days).split('/').reverse().join('-');

beforeEach(async () => {
  await AsyncStorage.clear();
  mockCentralBank();
});

it('fills in the rate, says where it comes from and calculates with it', async () => {
  await openApp();
  expect(await screen.findByDisplayValue('13,65')).toBeTruthy();
  expect(screen.getByText(SELIC_HINT)).toBeTruthy();
  await press('button', 'Calcular');
  expect(screen.getAllByText('Campo obrigatório')).toHaveLength(3);

  await typeCase2();
  await press('button', 'Calcular');
  expect(await screen.findByText('R$ 8,22')).toBeTruthy();
  expect(screen.getByText('13,65%')).toBeTruthy();
});

it('follows the investment until the user types a rate', async () => {
  await openApp();
  await screen.findByDisplayValue('13,65');
  await press('button', /Opções avançadas/);
  await press('radio', 'Poupança / isento');
  expect(rate()).toBe('8,05');
  expect(screen.getByText(/^Rendimento médio da poupança até/)).toBeTruthy();

  await press('radio', 'LCI / LCA');
  expect(rate()).toBe('');
  expect(screen.getByText(/^LCI e LCA costumam render menos que o CDI, que está perto de 13,65% ao ano/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Usar/ })).toBeNull();

  await type(RATE, '12');
  await press('radio', 'CDB / Tesouro Direto');
  expect(rate()).toBe('12');
  await press('button', 'Usar a Selic: 13,65%');
  expect(rate()).toBe('13,65');
  await press('radio', 'Poupança / isento');
  expect(rate()).toBe('8,05');
});

it('makes room for another rate, and comes back when none is typed', async () => {
  await openApp();
  const field = await screen.findByDisplayValue('13,65');
  await fireEvent(field, 'focus');
  expect(rate()).toBe('');
  expect(screen.getByPlaceholderText('13,65')).toBeTruthy();
  expect(screen.getByText(SELIC_HINT)).toBeTruthy();
  await fireEvent(field, 'blur');
  expect(rate()).toBe('13,65');

  await type(RATE, '15');
  await fireEvent(field, 'focus');
  expect(rate()).toBe('15');
  await fireEvent.changeText(field, '');
  await fireEvent(field, 'blur');
  expect(rate()).toBe('13,65');
});

it('offers the reference rate next to a typed one, and takes the same number as the reference', async () => {
  await openApp();
  await screen.findByDisplayValue('13,65');
  await type(RATE, '15,2');
  expect(rate()).toBe('15,20');
  expect(screen.queryByText(SELIC_HINT)).toBeNull();
  await type(RATE, '13.65');
  expect(screen.getByText(SELIC_HINT)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Usar/ })).toBeNull();

  await type(RATE, '15,2');
  await press('button', 'Limpar');
  expect(rate()).toBe('13,65');
});

it('keeps following the investment when it is changed from the result', async () => {
  await openApp();
  await screen.findByDisplayValue('13,65');
  await typeCase2();
  await press('button', 'Calcular');
  await press('button', /CDB . Tesouro Direto/);
  await press('radio', 'Poupança / isento');
  expect(rate()).toBe('8,05');
  await press('button', 'Calcular');
  expect(await screen.findByText('Pague à vista')).toBeTruthy();
  expect(screen.getByText('8,05%')).toBeTruthy();
});

it('keeps the rate of a saved calculation, and offers the current one', async () => {
  const calculation: Calculation = {
    calculatedOn: '2026-06-10',
    currency: 'BRL',
    country: 'BR',
    yearlyInterestRate: 0.1475,
    investment: 'TAXED',
    taxAnswers: {},
    offers: [{ store: null, cashPrice: 1808.04, totalInstallment: 1903.2, numberOfMonths: 12, downPayment: 0, firstPaymentAtPurchase: false }],
  };
  await saveCalculation(calculation, 'TV');
  await openApp();
  await screen.findByDisplayValue('13,65');
  await goTo('/history');
  await press('button', 'Editar valores de TV');
  expect(await screen.findByDisplayValue('14,75')).toBeTruthy();
  await press('button', 'Usar a Selic: 13,65%');
  await press('button', 'Calcular');
  expect(await screen.findByText('R$ 8,22')).toBeTruthy();
});

describe('without a connection', () => {
  it('asks for the rate the first time', async () => {
    mockCentralBank({ selic: offline, savings: offline });
    await openApp();
    expect(rate()).toBe('');
    expect(screen.getByText('Por exemplo, a taxa do CDI ou da Selic.')).toBeTruthy();
    await press('button', 'Calcular');
    expect(screen.getAllByText('Campo obrigatório')).toHaveLength(4);
    await typeCase2();
    await type(RATE, '14,75');
    await press('button', 'Calcular');
    expect(await screen.findByText('R$ 16,69')).toBeTruthy();
  });

  it('uses the last rate for up to 30 days, with its date', async () => {
    mockCentralBank({ selic: offline, savings: offline });
    await store(13.9, isoDaysAgo(30));
    await openApp();
    expect(await screen.findByDisplayValue('13,90')).toBeTruthy();
    expect(screen.getByText(new RegExp(`^Selic efetiva de ${formatDate(isoDaysAgo(30))}`))).toBeTruthy();
  });

  it('does not use an older one', async () => {
    mockCentralBank({ selic: offline, savings: offline });
    await store(13.9, isoDaysAgo(31));
    await openApp();
    await act(async () => {}); // what is on the device has been read
    expect(rate()).toBe('');
  });

  it('gets the rate when the app comes back to the screen, without touching a typed one', async () => {
    mockCentralBank({ selic: offline, savings: offline });
    await openApp();
    await press('button', 'Calcular');
    expect(screen.getAllByText('Campo obrigatório')).toHaveLength(4);
    const [, comeBack] = jest.mocked(AppState.addEventListener).mock.calls.at(-1)!;

    mockCentralBank();
    await act(async () => comeBack('background'));
    expect(rate()).toBe('');
    await act(async () => comeBack('active'));
    expect(await screen.findByDisplayValue('13,65')).toBeTruthy();
    expect(screen.getAllByText('Campo obrigatório')).toHaveLength(3);

    await type(RATE, '12');
    mockCentralBank({ selic: () => answer([{ data: daysAgo(0), valor: '13.40' }]) });
    await AsyncStorage.removeItem('cvi:reference-rates');
    await act(async () => comeBack('active'));
    expect(await screen.findByRole('button', { name: 'Usar a Selic: 13,40%' })).toBeTruthy();
    expect(rate()).toBe('12');
  });
});
