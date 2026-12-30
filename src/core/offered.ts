import type { CurrencyCode } from './types';

/**
 * The currencies people can choose in the app. For now only reais: paying at once with a discount or
 * in installments is an everyday choice in Brazil, where all the first users are.
 *
 * The app can calculate with every country in tax-rules.ts, and those rules stay there, tested.
 * Before adding a currency here, check the tax rules of its countries again: "Adding a currency" in
 * CLAUDE.md has the steps. The screens leave out a selector that has a single option.
 */
export const OFFERED_CURRENCIES: CurrencyCode[] = ['BRL'];
