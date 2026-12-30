import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { saveCalculation } from '@/storage/repository';

/** The parts of the screens that only show up when the app offers more than reais (see offered.ts). */

jest.mock('@/core/offered', () => ({ OFFERED_CURRENCIES: ['BRL', 'USD', 'EUR', 'GBP', 'ARS'] }));
jest.setTimeout(30_000); // the first render loads the whole app

const press = async (role: 'button' | 'radio', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const goTo = (path: '/' | '/history' | '/settings' | '/about') => act(() => router.navigate(path));

beforeEach(async () => {
  await AsyncStorage.clear();
  await renderRouter('./src/app', { initialUrl: '/' });
});

it('starts new calculations with the default country and options', async () => {
  await goTo('/settings');
  await press('radio', '€ EUR');
  await press('radio', 'Alemanha');
  await press('button', /Padrões das opções avançadas/);
  await press('radio', '9%');
  await goTo('/');
  await press('button', /Opções avançadas/);
  expect(screen.getByRole('radio', { name: 'Alemanha' })).toBeChecked();
  expect(screen.getByRole('radio', { name: '9%' })).toBeChecked();
});

it('keeps the chosen currency when the form is cleared', async () => {
  await press('radio', '£ GBP');
  await press('button', 'Limpar');
  expect(screen.getByRole('radio', { name: '£ GBP' })).toBeChecked();
});

it('lists the countries, and says the country of each saved calculation', async () => {
  await goTo('/about');
  expect(await screen.findByText(/^Brasil, Estados Unidos, Reino Unido, Argentina/)).toBeTruthy();

  await saveCalculation(
    {
      calculatedOn: '2026-12-29',
      currency: 'BRL',
      country: 'BR',
      yearlyInterestRate: 0.1475,
      investment: 'TAXED',
      taxAnswers: {},
      offers: [
        {
          store: null,
          cashPrice: 1808.04,
          totalInstallment: 1903.2,
          numberOfMonths: 12,
          downPayment: 0,
          firstPaymentAtPurchase: false,
        },
      ],
    },
    'Geladeira',
  );
  await goTo('/history');
  expect(await screen.findByText(/Brasil \(BRL\)/)).toBeTruthy();
  await press('button', 'Filtros');
  await press('radio', 'EUR');
  expect(screen.getByText('Nenhum cálculo corresponde aos filtros.')).toBeTruthy();
});
