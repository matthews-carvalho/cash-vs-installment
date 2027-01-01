import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import {
  changeOffer,
  emptyForm,
  formOf,
  isBlank,
  rateText,
  removeOffer,
  type CalcForm,
  type OfferForm,
} from '@/core/form';
import { OFFERED_CURRENCIES } from '@/core/offered';
import { referenceFor, type Reference } from '@/core/reference-rates';
import type { Calculation, CurrentCalculation } from '@/core/types';
import {
  NO_ERRORS,
  sectionsWithErrors,
  validateForm,
  type FormErrors,
  type Section,
} from '@/core/validate';
import { useReferenceRates } from '@/hooks/use-reference-rates';
import { loadCurrent, newId, saveCurrent } from '@/storage/repository';
import { today } from '@/utils/date';
import { useSettings } from './settings-context';

interface CalculatorContextValue {
  form: CalcForm;
  /** `keepErrors` while the user is fixing fields. Otherwise errors wait for the next try. */
  setForm: (form: CalcForm, options?: { keepErrors: boolean }) => void;
  /** The reference rate of the investment in the form. `null` if there is none. */
  reference: Reference | null;
  errors: FormErrors;
  isOpen: (section: Section) => boolean;
  toggle: (section: Section) => void;
  changeOffer: (index: number, patch: Partial<OfferForm>) => void;
  removeOffer: (index: number) => void;
  /** Validates the form. Returns true if there is a result to show. */
  calculate: () => boolean;
  /** Clears the fields and goes back to the default advanced options (PRD §5.1.5). */
  reset: () => void;
  /** Fills the form with an existing calculation. Saving it later can update the one with this id. */
  load: (calculation: Calculation, id: string, openSections?: Section[]) => void;
  /** Keeps the fields, but what they give next is another calculation. */
  startNew: () => void;
  /** The calculation on the results screen. `undefined` until storage has been read. */
  current: CurrentCalculation | null | undefined;
  /** After saving a copy, the user goes on with the copy. */
  continueAs: (id: string) => void;
}

const CalculatorContext = createContext<CalculatorContextValue | undefined>(undefined);

/** The input form and the current calculation, shared by the input, results and history screens. */
export function CalculatorProvider({ children }: PropsWithChildren) {
  const { settings } = useSettings();
  const { defaultCurrency, defaultEuroCountry, countryDefaults } = settings;
  const rates = useReferenceRates();
  const [form, setFormState] = useState<CalcForm>(() => emptyForm(settings));
  const [showErrors, setShowErrors] = useState(false);
  const [openSections, setOpenSections] = useState<Section[]>([]);
  /** The id of the calculation in the form. A new one gets it when it is calculated. */
  const [formId, setFormId] = useState<string | null>(null);
  const [current, setCurrent] = useState<CurrentCalculation | null>();

  // New defaults apply to a new form, never to one the user has started to fill in.
  useEffect(() => {
    setFormState((previous) =>
      isBlank(previous)
        ? emptyForm({ defaultCurrency, defaultEuroCountry, countryDefaults })
        : previous,
    );
  }, [defaultCurrency, defaultEuroCountry, countryDefaults]);

  useEffect(() => {
    loadCurrent().then((stored) => setCurrent((previous) => previous ?? stored));
  }, []);

  const reference = form.country
    ? referenceFor(form.country, form.investment, rates, today())
    : null;
  /** What the screen shows: the form with the reference rate, unless the user typed another. */
  const complete = { ...form, yearlyRate: rateText(form, reference) };

  const setForm: CalculatorContextValue['setForm'] = (next, options) => {
    setFormState(next);
    if (!options?.keepErrors) setShowErrors(false);
  };

  const isOpen = (section: Section) => openSections.includes(section);

  // OfferCard needs these three to stay the same between renders. React Compiler sees to that while
  // they only use state setters, so they get the previous state from the setter.
  const toggle = (section: Section) =>
    setOpenSections((previous) =>
      previous.includes(section)
        ? previous.filter((open) => open !== section)
        : [...previous, section],
    );
  const changeOfferAt = (index: number, patch: Partial<OfferForm>) =>
    setFormState((previous) => changeOffer(previous, index, patch));
  /** The offers after the removed one move up a place, and so do their sections. */
  const removeOfferAt = (index: number) => {
    setFormState((previous) => removeOffer(previous, index));
    setShowErrors(false);
    setOpenSections((previous) =>
      previous
        .filter((section) => section !== index)
        .map((section) => (section !== 'advanced' && section > index ? section - 1 : section)),
    );
  };

  const changeCurrent = (next: CurrentCalculation) => {
    setCurrent(next);
    saveCurrent(next);
  };

  const calculate = () => {
    const { calculation, errors } = validateForm(complete, today());
    setShowErrors(calculation === null);
    if (!calculation) {
      setOpenSections([...openSections, ...sectionsWithErrors(errors)]);
      return false;
    }
    const id = formId ?? newId();
    setFormId(id);
    changeCurrent({ id, calculation });
    return true;
  };

  const startNew = () => setFormId(null);

  const continueAs = (id: string) => {
    if (!current) return;
    // On the web, the form can already have another calculation than the result.
    if (formId === current.id) setFormId(id);
    changeCurrent({ ...current, id });
  };

  const reset = () => {
    // An old calculation may be in a currency that is no longer offered.
    setForm(emptyForm(settings, OFFERED_CURRENCIES.includes(form.currency) ? form : undefined));
    setOpenSections([]);
    startNew();
  };

  const load: CalculatorContextValue['load'] = (calculation, id, sections = []) => {
    const { country, investment } = calculation;
    setForm(formOf(calculation, referenceFor(country, investment, rates, today())));
    setFormId(id);
    setOpenSections(sections);
  };

  return (
    <CalculatorContext.Provider
      value={{
        form,
        setForm,
        reference,
        errors: showErrors ? validateForm(complete, today()).errors : NO_ERRORS,
        isOpen,
        toggle,
        changeOffer: changeOfferAt,
        removeOffer: removeOfferAt,
        calculate,
        reset,
        load,
        startNew,
        current,
        continueAs,
      }}>
      {children}
    </CalculatorContext.Provider>
  );
}

export function useCalculator(): CalculatorContextValue {
  const context = useContext(CalculatorContext);
  if (!context) throw new Error('useCalculator must be used within a CalculatorProvider');
  return context;
}
