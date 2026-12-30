import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import {
  changeOffer,
  emptyForm,
  formOf,
  isBlank,
  removeOffer,
  type CalcForm,
  type OfferForm,
} from '@/core/form';
import { OFFERED_CURRENCIES } from '@/core/offered';
import type { Calculation } from '@/core/types';
import {
  NO_ERRORS,
  sectionsWithErrors,
  validateForm,
  type FormErrors,
  type Section,
} from '@/core/validate';
import { loadCurrent, saveCurrent } from '@/storage/repository';
import { today } from '@/utils/date';
import { useSettings } from './settings-context';

interface CalculatorContextValue {
  form: CalcForm;
  /** `keepErrors` while the user is fixing fields. Otherwise errors wait for the next try. */
  setForm: (form: CalcForm, options?: { keepErrors: boolean }) => void;
  errors: FormErrors;
  isOpen: (section: Section) => boolean;
  toggle: (section: Section) => void;
  changeOffer: (index: number, patch: Partial<OfferForm>) => void;
  removeOffer: (index: number) => void;
  /** Validates the form. Returns true if there is a result to show. */
  calculate: () => boolean;
  /** Clears the fields and goes back to the default advanced options (PRD §5.1.5). */
  reset: () => void;
  /** Fills the form with an existing calculation. */
  load: (calculation: Calculation, openSections?: Section[]) => void;
  /** The calculation on the results screen. `undefined` until storage has been read. */
  current: Calculation | null | undefined;
}

const CalculatorContext = createContext<CalculatorContextValue | undefined>(undefined);

/** The input form and the current calculation, shared by the input, results and history screens. */
export function CalculatorProvider({ children }: PropsWithChildren) {
  const { settings } = useSettings();
  const { defaultCurrency, defaultEuroCountry, countryDefaults } = settings;
  const [form, setFormState] = useState<CalcForm>(() => emptyForm(settings));
  const [showErrors, setShowErrors] = useState(false);
  const [openSections, setOpenSections] = useState<Section[]>([]);
  const [current, setCurrent] = useState<Calculation | null>();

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

  const calculate = () => {
    const { calculation, errors } = validateForm(form, today());
    setShowErrors(calculation === null);
    if (!calculation) {
      setOpenSections([...openSections, ...sectionsWithErrors(errors)]);
      return false;
    }
    setCurrent(calculation);
    saveCurrent(calculation);
    return true;
  };

  const reset = () => {
    // An old calculation may be in a currency that is no longer offered.
    setForm(emptyForm(settings, OFFERED_CURRENCIES.includes(form.currency) ? form : undefined));
    setOpenSections([]);
  };

  const load: CalculatorContextValue['load'] = (calculation, sections = []) => {
    setForm(formOf(calculation));
    setOpenSections(sections);
  };

  return (
    <CalculatorContext.Provider
      value={{
        form,
        setForm,
        errors: showErrors ? validateForm(form, today()).errors : NO_ERRORS,
        isOpen,
        toggle,
        changeOffer: changeOfferAt,
        removeOffer: removeOfferAt,
        calculate,
        reset,
        load,
        current,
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
