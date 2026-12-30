import {
  addOffer,
  changeCountry,
  changeCurrency,
  changeIncomeBand,
  changeOffer,
  emptyForm,
  formOf,
  isBlank,
  removeOffer,
  type CalcForm,
  type FormDefaults,
  type OfferForm,
} from './form';
import {
  isCalculation,
  isTotalBelowCash,
  offersWithErrors,
  sectionsWithErrors,
  validateForm,
} from './validate';

const SETTINGS: FormDefaults = {
  defaultCurrency: 'BRL',
  defaultEuroCountry: null,
  countryDefaults: {},
};
const TODAY = '2026-12-27';

const OFFER: Partial<OfferForm> = {
  cashPrice: '1.808,04',
  totalInstallment: '1.903,20',
  numberOfMonths: '12',
};

function filled(offer: Partial<OfferForm> = {}, form: Partial<CalcForm> = {}): CalcForm {
  return { ...changeOffer(emptyForm(SETTINGS), 0, { ...OFFER, ...offer }), yearlyRate: '14,75', ...form };
}

const errorsOf = (form: CalcForm) => validateForm(form, TODAY).errors;

describe('defaults', () => {
  it('starts in Brazil with CDB, no down payment and the first installment in 30 days', () => {
    const form = emptyForm(SETTINGS);
    expect(form).toMatchObject({ currency: 'BRL', country: 'BR', investment: 'TAXED' });
    expect(form.offers).toEqual([expect.objectContaining({ downPayment: '', firstPaymentAtPurchase: false })]);
  });

  it('uses the defaults chosen in Settings', () => {
    const form = emptyForm({
      defaultCurrency: 'EUR',
      defaultEuroCountry: 'DE',
      countryDefaults: {
        DE: { investment: 'TAXED', firstPaymentAtPurchase: true, taxAnswers: { churchTax: 0.09, allowanceLeft: 250 } },
      },
    });
    expect(form.country).toBe('DE');
    expect(form.taxes).toMatchObject({ churchTax: 0.09, allowanceLeft: '250' });
    expect(form.offers[0].firstPaymentAtPurchase).toBe(true);
  });
});

describe('changing the currency or the country (PRD §5.1.3)', () => {
  it('keeps what was typed for the offer, clears the rate and resets the taxes', () => {
    const before = filled({ downPayment: '300', firstPaymentAtPurchase: true }, { investment: 'EXEMPT' });
    const after = changeCurrency(before, 'USD', SETTINGS);
    expect(after.offers).toEqual(before.offers);
    expect(after).toMatchObject({ currency: 'USD', country: 'US', yearlyRate: null, investment: 'TAXED' });
    expect(after.taxes).toMatchObject({ federalRate: 0.22, stateRate: '0' });
  });

  it('asks for the country when choosing EUR', () => {
    const euro = changeCurrency(filled(), 'EUR', SETTINGS);
    expect(euro.country).toBeNull();
    expect(errorsOf(euro)).toMatchObject({ country: 'countryRequired', yearlyRate: 'required' });
  });

  it('keeps a rate typed before choosing the first euro country, then clears it', () => {
    const typed = { ...changeCurrency(filled(), 'EUR', SETTINGS), yearlyRate: '2,5' };
    const germany = changeCountry(typed, 'DE', SETTINGS);
    expect(germany.yearlyRate).toBe('2,5');
    expect(changeCountry(germany, 'FR', SETTINGS).yearlyRate).toBeNull();
  });

  it('does nothing when choosing the same currency or country again', () => {
    const form = filled();
    expect(changeCurrency(form, 'BRL', SETTINGS)).toBe(form);
    expect(changeCountry(form, 'BR', SETTINGS)).toBe(form);
  });

  it('resets the allowance when the UK income tax band changes', () => {
    const { taxes } = changeCurrency(filled(), 'GBP', SETTINGS);
    expect(taxes.allowanceLeft).toBe('1.000');
    expect(changeIncomeBand(taxes, 'HIGHER').allowanceLeft).toBe('500');
    expect(changeIncomeBand(taxes, 'ADDITIONAL').allowanceLeft).toBe('0');
  });
});

describe('validation (PRD §5.1)', () => {
  it('turns a valid form into a calculation, with only the answers the country asks for', () => {
    const { calculation, errors } = validateForm(filled({ downPayment: '300' }), TODAY);
    expect(calculation).toEqual({
      calculatedOn: TODAY,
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
          downPayment: 300,
          firstPaymentAtPurchase: false,
        },
      ],
    });
    expect(isCalculation(calculation)).toBe(true);
    expect(errors).toEqual({ taxes: {}, offers: [{}] });
  });

  it.each<[Partial<OfferForm>, Partial<OfferForm>]>([
    [{ cashPrice: '' }, { cashPrice: 'required' }],
    [{ cashPrice: 'abc' }, { cashPrice: 'invalidNumber' }],
    [{ cashPrice: '0' }, { cashPrice: 'positive' }],
    [{ cashPrice: '0,001' }, { cashPrice: 'positive' }],
    [{ totalInstallment: '-5' }, { totalInstallment: 'positive' }],
    [{ numberOfMonths: '' }, { numberOfMonths: 'required' }],
    [{ numberOfMonths: '1' }, { numberOfMonths: 'monthsRange' }],
    [{ numberOfMonths: '361' }, { numberOfMonths: 'monthsRange' }],
    [{ numberOfMonths: '12,5' }, { numberOfMonths: 'integer' }],
    [{ downPayment: '-1' }, { downPayment: 'notNegative' }],
    [{ downPayment: '1808,04' }, { downPayment: 'downPaymentRange' }],
    [{ downPayment: '1903,20', cashPrice: '5000' }, { downPayment: 'downPaymentRange' }],
  ])('%j gives %j', (offer, expected) => {
    const errors = errorsOf(filled(offer));
    expect(errors.offers[0]).toEqual(expected);
    expect(sectionsWithErrors(errors)).toEqual('downPayment' in expected ? ['advanced'] : []);
  });

  it.each([['', 'required'], ['-1', 'rateRange'], ['1000,01', 'rateRange'], ['0', undefined], ['1000', undefined]])(
    'a yearly rate of "%s" gives %s',
    (yearlyRate, error) => expect(errorsOf(filled({}, { yearlyRate })).yearlyRate).toBe(error),
  );

  it.each(['2', '360'])('accepts %s months', (numberOfMonths) => {
    expect(validateForm(filled({ numberOfMonths }), TODAY).calculation).not.toBeNull();
  });

  it('validates the tax questions only when they are asked', () => {
    const usa = { ...changeCurrency(filled(), 'USD', SETTINGS), yearlyRate: '4,5' };
    const invalid = { ...usa, taxes: { ...usa.taxes, stateRate: '21' } };
    expect(errorsOf(invalid).taxes).toEqual({ stateRate: 'stateRateRange' });
    expect(sectionsWithErrors(errorsOf(invalid))).toEqual(['advanced']);
    const bills = validateForm({ ...invalid, investment: 'GOV_BOND' }, TODAY).calculation;
    expect(bills?.taxAnswers).toEqual({ federalRate: 0.22 });
    expect(validateForm({ ...invalid, investment: 'EXEMPT' }, TODAY).calculation?.taxAnswers).toEqual({});
  });

  it('requires the tax rate in another euro country, and accepts 0% for the Netherlands', () => {
    const euro = { ...changeCountry(changeCurrency(filled(), 'EUR', SETTINGS), 'OTHER_EURO', SETTINGS), yearlyRate: '2' };
    expect(errorsOf(euro).taxes).toEqual({ customRate: 'required' });
    const withRate = (customRate: string) => ({ ...euro, taxes: { ...euro.taxes, customRate } });
    expect(errorsOf(withRate('100,1')).taxes).toEqual({ customRate: 'customRateRange' });
    expect(validateForm(withRate('0'), TODAY).calculation?.taxAnswers).toEqual({ customRate: 0 });
  });

  it('notices a plan cheaper than cash but still calculates', () => {
    const cheap = filled({ totalInstallment: '1.700' });
    expect(isTotalBelowCash(cheap.offers[0])).toBe(true);
    expect(isTotalBelowCash(filled().offers[0])).toBe(false);
    expect(validateForm(cheap, TODAY).calculation).not.toBeNull();
  });
});

describe('several offers (PRD §5.1.4)', () => {
  it('adds and validates another offer', () => {
    const two = addOffer(filled({ store: ' Loja Azul ' }));
    expect(isBlank(two)).toBe(false);
    expect(errorsOf(two).offers).toEqual([
      {},
      { cashPrice: 'required', totalInstallment: 'required', numberOfMonths: 'required' },
    ]);
    const { calculation } = validateForm(changeOffer(two, 1, { ...OFFER, downPayment: '10' }), TODAY);
    expect(calculation?.offers.map(({ store, downPayment }) => [store, downPayment])).toEqual([
      ['Loja Azul', 0],
      [null, 10],
    ]);
    const invalid = errorsOf(changeOffer(two, 1, { ...OFFER, downPayment: 'x' }));
    expect(sectionsWithErrors(invalid)).toEqual([1]);
  });

  it('removes any of them, down to a single calculation without a store', () => {
    const named = (form: CalcForm, index: number, store: string) =>
      changeOffer(form, index, { ...OFFER, store });
    const three = named(named(addOffer(addOffer(filled({ store: 'A' }))), 1, 'B'), 2, 'C');
    const storesOf = (form: CalcForm) => form.offers.map((offer) => offer.store);
    expect(storesOf(removeOffer(three, 1))).toEqual(['A', 'C']);
    const last = removeOffer(removeOffer(three, 0), 0);
    expect(storesOf(last)).toEqual(['C']);
    expect(validateForm(last, TODAY).calculation?.offers).toEqual([
      expect.objectContaining({ store: null, cashPrice: 1808.04 }),
    ]);
  });

  it('has no limit, and says which offers have errors', () => {
    let form = filled({ firstPaymentAtPurchase: true });
    for (let index = 1; index < 200; index++) form = changeOffer(addOffer(form), index, OFFER);
    const { calculation } = validateForm(form, TODAY);
    expect(calculation?.offers).toHaveLength(200);
    expect(calculation?.offers.every((offer) => offer.firstPaymentAtPurchase)).toBe(true);
    expect(isCalculation(calculation)).toBe(true);
    expect(isCalculation({ ...calculation, offers: [] })).toBe(false);

    const errors = errorsOf(
      changeOffer(changeOffer(form, 3, { cashPrice: '' }), 150, { downPayment: 'x' }),
    );
    expect(offersWithErrors(errors)).toEqual([3, 150]);
    expect(sectionsWithErrors(errors)).toEqual([150]);
  });
});

it('a calculation loaded into the form validates to the same calculation', () => {
  const usa = { ...changeCurrency(filled({ downPayment: '99,90', firstPaymentAtPurchase: true }), 'USD', SETTINGS), yearlyRate: '4,125' };
  const { calculation } = validateForm(
    changeOffer(addOffer({ ...usa, taxes: { ...usa.taxes, federalRate: 0.37, stateRate: '6,85' } }), 1, OFFER),
    TODAY,
  );
  expect(calculation).not.toBeNull();
  expect(validateForm(formOf(calculation!), TODAY).calculation).toEqual(calculation);
});
