import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Appearance } from 'react-native';

import { addCalculation } from '@/storage/repository';

/** The main flows through the real screens. The figures come from PRD §5.2.9. */

jest.setTimeout(30_000); // the first render loads the whole app

const press = async (role: 'button' | 'radio', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));

const type = async (label: string, text: string, index = 0) => {
  const field = (await screen.findAllByLabelText(label))[index];
  await fireEvent.changeText(field, text);
  await fireEvent(field, 'blur');
};

const typeOffer = async (cash: string, total: string, months: string, index = 0) => {
  await type('Preço à vista', cash, index);
  await type('Total parcelado', total, index);
  await type('Número de parcelas', months, index);
};

const calculateCase2 = async () => {
  await typeOffer('1808,04', '1903,20', '12');
  await type('Rendimento anual do seu investimento', '14,75');
  await press('button', 'Calcular');
  await screen.findByText('R$ 16,69');
};

const goTo = (path: '/' | '/history' | '/settings' | '/about') => act(() => router.navigate(path));

beforeEach(async () => {
  await AsyncStorage.clear();
  await renderRouter('./src/app', { initialUrl: '/' });
});

it('shows what is missing, then the result', async () => {
  await press('button', 'Calcular');
  expect(screen.getAllByText('Campo obrigatório')).toHaveLength(4);

  await calculateCase2();
  for (const text of ['Pague parcelado', '12,58% ao ano', '10,01% ao ano', 'R$ 30,54']) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(screen.queryByText('R$ 2,84')).toBeNull();
  await press('button', 'Tabela de amortização');
  expect(screen.getByText('R$ 2,84')).toBeTruthy();
});

it('says that the table scrolls sideways only where it does not fit', async () => {
  await calculateCase2();
  await press('button', 'Tabela de amortização');
  const showOn = (width: number) =>
    fireEvent(screen.getByText('Coeficiente'), 'layout', { nativeEvent: { layout: { width } } });

  await showOn(300);
  expect(screen.getByText('Role para o lado para ver todas as colunas.')).toBeTruthy();
  await showOn(2000);
  expect(screen.queryByText('Role para o lado para ver todas as colunas.')).toBeNull();
});

it('warns about a total below the cash price only after it is typed', async () => {
  const warning = /O total parcelado é menor/;
  await type('Preço à vista', '1000');
  const total = screen.getByLabelText('Total parcelado');
  await fireEvent(total, 'focus');
  await fireEvent.changeText(total, '900');
  expect(screen.queryByText(warning)).toBeNull();
  await fireEvent(total, 'blur');
  expect(screen.getByText(warning)).toBeTruthy();
});

it('goes from the tax applied to the options that change it', async () => {
  await calculateCase2();
  await press('button', /CDB . Tesouro Direto/);
  await press('radio', 'LCI / LCA');
  await press('button', 'Calcular');
  expect(await screen.findByText('R$ 38,71')).toBeTruthy();
});

it('opens a hidden option that has an error', async () => {
  await press('button', /Opções avançadas/);
  await type('Entrada', '5000');
  await press('button', /Opções avançadas/);
  expect(screen.queryByLabelText('Entrada')).toBeNull();
  await typeOffer('1808,04', '1903,20', '12');
  await press('button', 'Calcular');
  expect(screen.getByText(/A entrada deve ser menor/)).toBeTruthy();
});

it('compares two offers', async () => {
  await press('button', 'Comparar com outra oferta');
  await typeOffer('854,91', '899,90', '7');
  await typeOffer('930,57', '930,60', '18', 1);
  await type('Loja (opcional)', 'Loja Azul', 1);
  await type('Rendimento anual do seu investimento', '14,75');
  await press('button', 'Calcular');
  expect(await screen.findByText('Melhor oferta: Loja Azul')).toBeTruthy();
  expect(screen.getByText('R$ 851,87')).toBeTruthy();

  await press('button', /Oferta A/);
  expect(await screen.findByText('Pague à vista')).toBeTruthy();
});

it('compares as many offers as the user adds, from the cheapest to the most expensive', async () => {
  await press('button', 'Comparar com outra oferta');
  await press('button', 'Adicionar outra oferta');
  await press('button', 'Adicionar outra oferta');
  await press('button', 'Adicionar outra oferta');
  await typeOffer('854,91', '899,90', '7');
  await typeOffer('930,57', '930,60', '18', 1);
  await type('Loja (opcional)', 'Loja Azul', 1);
  await typeOffer('700', '710', '2', 2);
  await typeOffer('849', '989', '10', 3);
  await type('Loja (opcional)', 'Loja Verde', 3);
  await type('Rendimento anual do seu investimento', '14,75');
  await press('button', 'Calcular');
  expect(screen.getByText('Confira os campos em vermelho: Oferta E.')).toBeTruthy();
  await press('button', 'Remover oferta E');

  // Offer D takes the place of offer C, with its values and its open section.
  await fireEvent.press(screen.getAllByRole('button', { name: /^Entrada e primeira/ })[3]);
  await press('button', 'Remover oferta C');
  expect(screen.queryByText('Oferta D')).toBeNull();
  expect(screen.getAllByLabelText('Loja (opcional)').map((field) => field.props.value)).toEqual([
    '', 'Loja Azul', 'Loja Verde',
  ]);
  const sections = screen.getAllByRole('button', { name: /^Entrada e primeira/ });
  expect(sections.map((section) => section.props.accessibilityState.expanded)).toEqual([false, false, true]);

  await press('button', 'Calcular');
  expect(await screen.findByText('Melhor oferta: Loja Verde')).toBeTruthy();
  expect(screen.getByText(/^R\$ 2,87 mais barato.*segunda melhor: Loja Azul\.$/)).toBeTruthy();
  const stores = screen.getAllByRole('button', { name: /^(Loja|Oferta) .*Custo hoje/ });
  expect(stores.map((store) => store.props.accessibilityHint)).toEqual([
    'Ver resultado completo de Loja Verde',
    'Ver resultado completo de Loja Azul',
    'Ver resultado completo de Oferta A',
  ]);
  await fireEvent.press(stores[1]);
  expect(await screen.findByText('Pague parcelado')).toBeTruthy();

  await act(() => router.back());
  await press('button', 'Salvar');
  await type('Nome', 'TV');
  await fireEvent.press(screen.getAllByRole('button', { name: 'Salvar' }).at(-1)!);
  await goTo('/history');
  expect(await screen.findByText('Oferta A × Loja Azul × Loja Verde')).toBeTruthy();
  expect(screen.getByText(/^Melhor oferta: Loja Verde · Economia de/)).toBeTruthy();
});

it('goes back to a single calculation when only one offer is left', async () => {
  await press('button', 'Comparar com outra oferta');
  await typeOffer('500', '520', '5');
  await typeOffer('1808,04', '1903,20', '12', 1);
  await press('button', 'Remover oferta A');
  expect(screen.queryByText('Oferta A')).toBeNull();
  await type('Rendimento anual do seu investimento', '14,75');
  await press('button', 'Calcular');
  expect(await screen.findByText('R$ 16,69')).toBeTruthy();
});

it('saves, finds, reopens, edits and deletes a calculation', async () => {
  await calculateCase2();
  await press('button', 'Salvar');
  await type('Nome', 'Televisão');
  await fireEvent.press(screen.getAllByRole('button', { name: 'Salvar' }).at(-1)!);
  expect(await screen.findByText('Cálculo salvo no histórico')).toBeTruthy();

  await press('button', 'Novo cálculo');
  await goTo('/history');
  await type('Buscar por nome', 'geladeira');
  expect(await screen.findByText('Nenhum cálculo corresponde aos filtros.')).toBeTruthy();
  await type('Buscar por nome', 'televisao');
  await press('button', /^Televisão/);
  expect(await screen.findByText(/somente leitura/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();

  await press('button', 'Editar valores');
  expect(await screen.findByDisplayValue('1.808,04')).toBeTruthy();

  await goTo('/history');
  await press('button', 'Excluir Televisão');
  await press('button', 'Excluir');
  expect(await screen.findByText('Nenhum cálculo salvo ainda.')).toBeTruthy();
});

it('starts new calculations with the default options', async () => {
  await goTo('/settings');
  await press('button', /Padrões das opções avançadas/);
  await press('radio', 'LCI / LCA');
  await goTo('/');
  await press('button', /Opções avançadas/);
  expect(screen.getByRole('radio', { name: 'LCI / LCA' })).toBeChecked();
});

it('only offers reais, without asking for a currency or a country', async () => {
  expect(screen.queryByText('Moeda')).toBeNull();
  await goTo('/settings');
  await press('button', /Padrões das opções avançadas/);
  expect(screen.queryByText('Moeda padrão')).toBeNull();
  expect(screen.queryByText('País')).toBeNull();
  await goTo('/about');
  expect(await screen.findByText('Brasil')).toBeTruthy();
  expect(screen.queryByText(/Estados Unidos/)).toBeNull();
  await goTo('/history');
  await press('button', 'Filtros');
  expect(screen.getByText('Decisão')).toBeTruthy();
  expect(screen.queryByText('Moeda')).toBeNull();
});

it('still opens and edits a calculation saved in another currency', async () => {
  await addCalculation(
    {
      calculatedOn: '2026-12-29',
      currency: 'USD',
      country: 'US',
      yearlyInterestRate: 0.04,
      investment: 'TAXED',
      taxAnswers: { federalRate: 0.22, stateRate: 0 },
      offers: [
        {
          store: null,
          cashPrice: 1000,
          totalInstallment: 1100,
          numberOfMonths: 12,
          downPayment: 0,
          firstPaymentAtPurchase: false,
        },
      ],
    },
    'Notebook',
  );
  await goTo('/history');
  await press('button', /^Notebook.*Estados Unidos \(USD\)/);
  expect(await screen.findByText('US$ 1.100,00')).toBeTruthy();

  await press('button', 'Editar valores');
  expect(await screen.findByRole('radio', { name: 'US$ USD' })).toBeChecked();
  expect(screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)).toEqual([
    'R$ BRL',
    'US$ USD',
  ]);
  await press('button', 'Limpar');
  expect(screen.queryByText('Moeda')).toBeNull();
});

it('hands the chosen theme to the system, and leaves it to the phone again', async () => {
  const setScheme = jest.spyOn(Appearance, 'setColorScheme');
  await goTo('/settings');
  for (const [name, scheme] of [
    ['Escuro', 'dark'],
    ['Claro', 'light'],
    ['Sistema', 'unspecified'],
  ]) {
    await press('radio', name);
    expect(setScheme).toHaveBeenLastCalledWith(scheme);
  }
  setScheme.mockRestore();
});
