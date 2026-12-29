import { PDFDocument } from 'pdf-lib';

import { evaluateComparison, evaluateOffer } from '@/core/evaluate';
import type { Calculation, Offer, SavedCalculation } from '@/core/types';
import i18n from '@/i18n';
import { filterHistory, type HistoryFilter } from './filter';
import { buildPdf } from './pdf';
import {
  amortizationTable,
  balanceRows,
  breakEvenText,
  comparisonHeadline,
  figureRows,
  fileName,
  listOf,
  noticesOf,
  offerName,
  offerOptions,
  offerTitle,
  taxLine,
} from './report';

const offer = (cashPrice: number, totalInstallment: number, numberOfMonths: number, more: Partial<Offer> = {}): Offer => ({
  store: null, cashPrice, totalInstallment, numberOfMonths, downPayment: 0, firstPaymentAtPurchase: false, ...more,
});

const calculation = (patch: Partial<Calculation> = {}): Calculation => ({
  calculatedOn: '2026-12-27', currency: 'BRL', country: 'BR', yearlyInterestRate: 0.1475, investment: 'TAXED', taxAnswers: {},
  offers: [offer(1808.04, 1903.2, 12)], ...patch,
});
const TV = calculation({ offers: [offer(854.91, 899.9, 7), offer(930.57, 930.6, 18, { store: 'Loja Azul' })] });
/** The same TV in two more stores. */
const FOUR = calculation({
  offers: [...TV.offers, offer(849, 989, 10), offer(899, 899, 10, { store: 'Loja Verde', firstPaymentAtPurchase: true })],
});

// Intl uses no-break spaces, which are hard to read in expected values.
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/g, ' '));

afterEach(() => i18n.changeLanguage('pt-BR'));

describe('the tax applied', () => {
  it.each<[string, Partial<Calculation>]>([
    ['Brasil · CDB / Tesouro Direto · IR de 22,5% a 15%, conforme o prazo', {}],
    ['Brasil · LCI / LCA · 5% de imposto', { investment: 'LCI_LCA' }],
    ['Brasil · Poupança / isento · sem imposto', { investment: 'EXEMPT' }],
    ['Estados Unidos · Poupança ou fundo money market · 22% federal + 6,85% estadual', { currency: 'USD', country: 'US', taxAnswers: { federalRate: 0.22, stateRate: 0.0685 } }],
    ['Estados Unidos · Treasury bills · 22% federal', { currency: 'USD', country: 'US', investment: 'GOV_BOND', taxAnswers: { federalRate: 0.22 } }],
    ['Reino Unido · Conta poupança · 20% sobre os juros acima de £ 1.000,00 por ano', { currency: 'GBP', country: 'GB', taxAnswers: { incomeBand: 'BASIC', allowanceLeft: 1000 } }],
    ['Reino Unido · Conta poupança · 24% sobre os juros acima de £ 1.000,00 por ano', { currency: 'GBP', country: 'GB', calculatedOn: '2027-04-06', taxAnswers: { incomeBand: 'BASIC', allowanceLeft: 1000 } }],
    ['Alemanha · Conta poupança (Tagesgeld) · 27,995% de imposto', { currency: 'EUR', country: 'DE', taxAnswers: { churchTax: 0.09, allowanceLeft: 0 } }],
    ['Itália · Conto deposito · 26% de imposto + 0,2% ao ano de imposto de selo sobre o saldo', { currency: 'EUR', country: 'IT' }],
    ['Espanha · Conta remunerada ou depósito · 19% a 30%, por faixa anual de juros', { currency: 'EUR', country: 'ES' }],
    ['Argentina · Plazo fijo ou caja de ahorro em pesos · sem imposto', { currency: 'ARS', country: 'AR', investment: 'EXEMPT' }],
    ['Outro país do euro · Conta poupança · sem imposto', { currency: 'EUR', country: 'OTHER_EURO', taxAnswers: { customRate: 0 } }],
  ])('%s', (text, patch) => expect(plain(taxLine(calculation(patch)))).toBe(text));
});

describe('a single offer', () => {
  it('shows the figures of reference case 2', () => {
    const c = calculation();
    const result = evaluateOffer(c);
    expect(breakEvenText(result.breakEvenRate, 'BR')).toBe('12,58% ao ano');
    expect(plain(figureRows(c, result).map((row) => row.value))).toEqual([
      '10,01% ao ano', 'R$ 95,16', 'R$ 158,60', 'R$ 30,54', '19,84%',
    ]);
    expect(plain(balanceRows(c, result).map((row) => row.value))).toEqual([
      'R$ 2,84', 'R$ 123,43', 'R$ 106,74', 'R$ 16,69',
    ]);
    expect(noticesOf(c, result).map((notice) => notice.tone)).toEqual(['info', 'warning']);
  });

  it.each<[string[], Partial<Calculation>]>([
    [['Mês', 'Total investido', 'Coeficiente', 'Com juros', 'Alíquota', 'Imposto', 'Resgate', 'Parcela'], {}],
    [['Mês', 'Total investido', 'Coeficiente', 'Com juros', 'Imposto', 'Resgate', 'Parcela'], { currency: 'EUR', country: 'PT' }],
    [['Mês', 'Total investido', 'Coeficiente', 'Com juros', 'Parcela'], { investment: 'EXEMPT' }],
  ])('the amortization table has the columns %j', (header, patch) => {
    const c = calculation(patch);
    const table = amortizationTable(c, evaluateOffer(c));
    expect(table.header).toEqual(header);
    expect(table.rows).toHaveLength(12);
    expect(table.rows.every((row) => row.length === header.length)).toBe(true);
  });

  it('marks the months when the money has run out', () => {
    // Without interest, 30 years of Italian stamp duty eat the last installments.
    const c = calculation({ currency: 'EUR', country: 'IT', yearlyInterestRate: 0, offers: [offer(36000, 36000, 360)] });
    const { rows, redRows } = amortizationTable(c, evaluateOffer(c));
    const negative = rows.flatMap((row, index) => (row[1].startsWith('-') ? [index] : []));
    expect(negative.length).toBeGreaterThan(0);
    expect(redRows).toEqual(negative);
    expect(amortizationTable(calculation(), evaluateOffer(calculation())).redRows).toEqual([]);
  });

  it('labels rates as TNA and TEA in Argentina', () => {
    const c = calculation({ currency: 'ARS', country: 'AR', investment: 'EXEMPT', yearlyInterestRate: 0.37, offers: [offer(1000000, 1180000, 6)] });
    const result = evaluateOffer(c);
    expect(breakEvenText(result.breakEvenRate, 'AR')).toBe('TNA de 59,31%');
    expect(figureRows(c, result)[0].value).toBe('TEA de 78,45%');
  });

  it('explains the cases without a break-even rate', () => {
    expect(breakEvenText(0, 'BR')).toBe('Parcelar vence com qualquer rendimento');
    expect(breakEvenText(null, 'BR')).toBe('À vista vence com qualquer rendimento');
    const c = calculation({ offers: [offer(1000, 2200, 2, { firstPaymentAtPurchase: true })] });
    expect(figureRows(c, evaluateOffer(c))[0].value).toBe('—');
  });

  it('asks to check a plan cheaper than cash', () => {
    const c = calculation({ offers: [offer(1000, 900, 10)] });
    expect(noticesOf(c, evaluateOffer(c))[0].text).toMatch('Confira os valores');
  });
});

describe('a comparison', () => {
  it('names the store, the way to pay and the savings', () => {
    expect(plain(comparisonHeadline(TV, evaluateComparison(TV)))).toEqual({
      title: 'Melhor oferta: Loja Azul',
      wayToPay: '18x de R$ 51,70',
      subtitle: 'R$ 3,04 mais barato, em dinheiro de hoje, que o melhor preço de Oferta A.',
    });
  });

  it('compares the best of several offers with the second', () => {
    const comparison = evaluateComparison(FOUR);
    expect(plain(comparisonHeadline(FOUR, comparison))).toEqual({
      title: 'Melhor oferta: Oferta C',
      wayToPay: 'À vista por R$ 849,00',
      subtitle: 'R$ 2,87 mais barato, em dinheiro de hoje, que a segunda melhor: Loja Azul.',
    });
    expect(noticesOf(FOUR, comparison).map((notice) => notice.text)).toEqual([
      'É praticamente um empate entre as melhores ofertas. Escolha a mais simples.',
    ]);
    expect(comparison.ranking.map((index) => offerName(FOUR, index))).toEqual([
      'Oferta C', 'Loja Azul', 'Oferta A', 'Loja Verde',
    ]);
  });

  it('lists the four options, each offer with its better way to pay first, and highlights the best', () => {
    const comparison = evaluateComparison(TV);
    const options = [0, 1].flatMap((index) => offerOptions(TV, comparison, index));
    expect(plain(options.map(({ way, totalPaid, costToday }) => [way, totalPaid, costToday]))).toEqual([
      ['À vista', 'R$ 854,91', 'R$ 854,91'],
      ['7x de R$ 128,56', 'R$ 899,90', 'R$ 867,98'],
      ['18x de R$ 51,70', 'R$ 930,60', 'R$ 851,87'],
      ['À vista', 'R$ 930,57', 'R$ 930,57'],
    ]);
    expect(options.map((option) => option.isBest)).toEqual([false, false, true, false]);
    expect(options.map((option) => option.firstPayment)).toEqual([undefined, 'Em 30 dias', 'Em 30 dias', undefined]);
  });

  it('says when the offers cost the same, and highlights the best way to pay each', () => {
    const headlineOf = (c: Calculation) => plain(comparisonHeadline(c, evaluateComparison(c)));
    const bestOf = (c: Calculation) =>
      c.offers.map((_, index) => offerOptions(c, evaluateComparison(c), index).map((option) => option.isBest));
    const same = calculation({ offers: [offer(500, 520, 5), offer(500, 550, 10)] });
    const subtitle = 'Cada uma custa R$ 500,00 em dinheiro de hoje.';
    expect(headlineOf(same)).toEqual({ title: 'As ofertas custam o mesmo', subtitle });
    expect(bestOf(same)).toEqual([[true, false], [true, false]]);

    const some = calculation({ offers: [offer(500, 520, 5), offer(520, 560, 4), offer(500, 550, 10, { store: 'Loja Azul' })] });
    expect(headlineOf(some)).toEqual({ title: 'Melhores ofertas: Oferta A e Loja Azul', subtitle });
    expect(bestOf(some)).toEqual([[true, false], [false, false], [true, false]]);
  });

  it('tells apart offers without a store and offers of the same store', () => {
    expect([0, 25, 26, 51, 52, 701, 702].map(offerTitle)).toEqual([
      'Oferta A', 'Oferta Z', 'Oferta AA', 'Oferta AZ', 'Oferta BA', 'Oferta ZZ', 'Oferta AAA',
    ]);
    const stores = ['Loja Azul', null, 'Loja Verde', 'Loja Azul'];
    const c = calculation({ offers: stores.map((store) => offer(500, 520, 5, { store })) });
    expect(stores.map((_, index) => offerName(c, index))).toEqual([
      'Loja Azul (A)', 'Oferta B', 'Loja Verde', 'Loja Azul (D)',
    ]);
    expect([['A'], ['A', 'B'], ['A', 'B', 'C']].map(listOf)).toEqual(['A', 'A e B', 'A, B e C']);
  });
});

describe('PDF', () => {
  const pagesOf = async (c: Calculation, name?: string) =>
    (await PDFDocument.load(await buildPdf(c, name))).getPageCount();

  it('fits a typical purchase in two pages and 360 months in several', async () => {
    expect(await pagesOf(calculation())).toBeLessThanOrEqual(2);
    expect(await pagesOf(calculation({ offers: [offer(300000, 900000, 360)] }))).toBeGreaterThan(5);
  });

  it('works for a comparison, in both languages, and with text the fonts lack', async () => {
    await buildPdf(TV, 'TV 55” 📺 電視');
    await buildPdf(TV, '📺');
    i18n.changeLanguage('en');
    await buildPdf(TV);
  });

  it('works with any number of offers', async () => {
    const offers = Array.from({ length: 80 }, (_, i) => offer(900 + i, 1000 + i, 10, { store: `Loja ${i % 30}` }));
    expect(await pagesOf(calculation({ offers: offers.slice(0, 5) }))).toBeLessThanOrEqual(2);
    expect(await pagesOf(calculation({ offers }))).toBeGreaterThan(5);
  });

  it('works with huge numbers and very long names', async () => {
    const huge = offer(9999999999999, 99999999999999, 360, { store: 'L'.repeat(300) });
    await buildPdf(calculation({ yearlyInterestRate: 10, offers: [huge] }), 'nome '.repeat(80));
    await buildPdf(calculation({ yearlyInterestRate: 10, offers: [huge, huge] }));
  });

  it('gives files a simple name', () => {
    expect(fileName(calculation(), 'TV 55” é ótima!')).toBe('cash-vs-installments-tv-55-e-otima');
    expect(fileName(calculation())).toBe('cash-vs-installments-resultado');
    expect(fileName(calculation(), '📺')).toBe('cash-vs-installments');
  });
});

describe('history filter', () => {
  const entry = (name: string, patch: Partial<SavedCalculation> = {}) =>
    ({ ...calculation(), id: name, name, savedAt: new Date(2026, 11, 27, 12).toISOString(), decision: 'CASH', ...patch }) as SavedCalculation;
  const entries = [
    entry('Televisão'),
    entry('Geladeira', { decision: 'INSTALLMENTS', currency: 'USD' }),
    // 23:30 local time is already the next day in UTC for the Americas.
    entry('Fogão', { savedAt: new Date(2026, 11, 26, 23, 30).toISOString() }),
  ];
  const names = (filter: Partial<HistoryFilter>) =>
    filterHistory(entries, { query: '', decision: null, currency: null, from: null, to: null, ...filter }).map((e) => e.name);

  it.each<[Partial<HistoryFilter>, string[]]>([
    [{}, ['Televisão', 'Geladeira', 'Fogão']],
    [{ query: ' televisao ' }, ['Televisão']],
    [{ query: 'ÃO' }, ['Televisão', 'Fogão']],
    [{ decision: 'INSTALLMENTS' }, ['Geladeira']],
    [{ currency: 'BRL' }, ['Televisão', 'Fogão']],
    [{ from: '2026-12-27' }, ['Televisão', 'Geladeira']],
    [{ to: '2026-12-26' }, ['Fogão']],
    [{ from: '2026-12-26', to: '2026-12-26' }, ['Fogão']],
    [{ from: '2026-12-28' }, []],
  ])('%j', (filter, expected) => expect(names(filter)).toEqual(expected));
});
