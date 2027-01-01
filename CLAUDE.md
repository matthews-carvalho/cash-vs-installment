# CLAUDE.md

Guidance for working in this repository.

## What this is

**Cash vs. Installments** — an Expo (React Native) + Expo Router + TypeScript app that
tells a consumer whether paying **cash** or **in installments** is better, by comparing the
money each option leaves on the day of the last installment, after the tax on what the money
earned meanwhile. It also compares offers for the same product, from as many stores as people
want. Mobile-first, runs on Android/iOS/web from one codebase. It works offline and needs no
account, and all data stays on the device. The only thing it uses the internet for is the reference
rates, from the Central Bank of Brazil. Primary language pt-BR; English bundle ready.

The spec is `docs/CashVsInstallments_PRD_v1.7.md`. It replaces the older versions and the
spreadsheet next to it wherever they disagree (PRD §11). The `docs/` folder isn't in the repository.

## Environment — read this first

The machine's **default Node is 14, which is too old for Expo**. Always select Node 22
via nvm before running anything:

```bash
nvm use 22        # version pinned in .nvmrc
```

## Commands

```bash
npm test                          # Jest — engine, form, storage, texts and the main screen flows
npx tsc --noEmit                  # type check (excludes *.test.* — those run via Jest)
npm run web | android | ios       # start the app on a platform
npm start                         # Expo dev server (pick platform interactively)
npm run build:web                 # production web app in dist/, with the offline service worker;
                                  # also validates SSR of every route
```

README.md has the steps for an Android APK. Every version has to be signed with the same key, which
is kept outside the repository.

Run `npx tsc --noEmit` and `npm test` before considering a change done.

## Architecture

```
src/
  app/                 # Expo Router file-based routes
    _layout.tsx        # root: GestureHandlerRootView > SettingsProvider > CalculatorProvider > Stack
    (tabs)/            # bottom tabs: index (Calculate), history, settings, about
    results.tsx        # pushed screen: the current calculation, a saved one in read-only mode
                       # (?id=…), or one offer of a comparison (?offer=…, its position)
    +html.tsx          # page around the web app; registers the service worker
    +not-found.tsx     # unknown addresses go to the calculator
  core/                # PURE domain logic, no React Native imports
    calc.ts            # the calculation engine (PRD §5.2) — single source of truth
    tax-rules.ts       # countries, investments and their taxes (PRD §5.2.3), by date
    offered.ts         # the currencies people can choose: only BRL for now
    reference-rates.ts # the yearly rate that the app fills in, by investment (PRD §5.1.6)
    evaluate.ts        # runs the engine for a Calculation, with its country's rule and rate
    form.ts            # the input form as typed, and what each change does to the other fields
    validate.ts        # form -> Calculation or i18n error keys; also checks stored calculations
    types.ts           # Calculation, Offer, SavedCalculation, …
  storage/             # AsyncStorage (localStorage on web)
    repository.ts      # history CRUD and the current calculation; tolerates corrupt/missing data
    settings.ts        # theme, default currency and default options of each country
    reference-rates.ts # gets the rates from the Central Bank of Brazil and keeps the last ones
  context/
    settings-context.tsx    # SettingsProvider: loads settings, exposes resolvedScheme
    calculator-context.tsx  # CalculatorProvider: the form, its reference rate and id, and the
                            # current calculation
  hooks/
    use-theme.ts            # returns active Colors set, honoring the manual theme override
    use-keyboard-space.ts   # keeps the field being typed in above the keyboard
    use-reference-rates.ts  # updates the rates when the app opens or comes back to the screen
  components/          # reusable UI (Screen, ResultCard, DataTable, dialogs, Button, …)
  i18n/                # i18next init + locales/{pt-BR,en}.json
  utils/
    report.ts          # every text and figure of a result, shared by the screens, PNG and PDF
    format.ts          # numbers, money and dates (Intl); parse.ts reads typed numbers
    pdf.ts             # draws the PDF; export.ts shares files on phones, export.web.ts downloads
  constants/theme.ts   # Colors (light/dark), Spacing, Fonts
  app.test.tsx         # the main flows, through the real routes
  app.rates.test.tsx   # the filled-in rate, with and without a connection
  app.currencies.test.tsx  # what the screens show only when several currencies are offered
jest/                  # setup of the tests, and a stand-in for the Central Bank
scripts/make-offline.mjs  # adds the service worker to the web build
```

Data flow: the **Input screen** edits the form in `CalculatorContext`. Calculate runs
`core/validate`, stores the `Calculation` in the context and on the device, and opens
**Results**, which evaluates it with `core/evaluate` and renders it with `utils/report`. The
values never go in the URL (PRD NFR-03), only the id of a saved entry. Saving writes a
`SavedCalculation` through `storage/repository`; **History** reads it back and can reopen a
result read-only or load it back into the form. Saving that one again can update the entry.

## Conventions

- **All user-facing strings go through i18n** (`useTranslation` / `t('…')`). Add keys to
  both `pt-BR.json` and `en.json`. Don't hardcode display text in components.
- **One engine.** Any calculation must come from `core/calc.ts`. The About screen's worked
  example calls the same function — don't duplicate the math.
- **One report.** Labels and figures of a result come from `utils/report.ts`, so the screen,
  the image and the PDF always say the same.
- **Tax rules are data.** Rates and allowances live in `core/tax-rules.ts` with the date they
  apply from. After checking them against the PRD's sources, update `TAX_RULES_CHECKED_ON`,
  which the About screen shows.
- **Theming via `useTheme()`** + `ThemedText`/`ThemedView`; never hardcode hex colors in
  screens (define semantic colors in `constants/theme.ts`). Light and dark must stay at parity.
- **What the system draws follows the phone's theme, not the app's**, unless it is told:
  `app/_layout.tsx` styles Android's bars, and `SettingsProvider` hands the chosen theme over.
- **Currency is per-calculation**, symbol-only (no FX conversion). Format through
  `utils/format.ts` (Intl), never manual string concatenation.
- **Only reais are offered, but every currency still works.** A selector with a single option isn't
  shown, and a saved calculation in another currency still opens and can be edited. Keep the other
  countries' rules, texts and tests in the code. See "Adding a currency" below.
- **A calculation gets its id when it first runs**, not when it is saved, and keeps it until Reset
  or New Calculation. `saveCalculation` replaces the entry with the same id, so whatever is saved
  apart, such as a copy or one offer of a comparison, needs an id from `newId`.
- **An empty `yearlyRate` in the form means the reference rate**, if the investment has one. Read
  the rate with `rateText`, not straight from the form.
- **The Central Bank gets a new address every day**, with the dates of the last 30 days. It can
  answer a repeated address with an empty "304 Not Modified" (see `storage/reference-rates.ts`).
- **An offer is known by its position in the list**: in the form, its errors and open sections, the
  ranking, `?offer=` and saved comparisons. Show it with `offerName` from `utils/report.ts`, which
  also tells apart two offers from the same store.
- **There is no limit of offers**, so nothing may assume two, and typing in one must not draw the
  others again. `OfferCard` takes care of that as long as the functions it gets stay the same.
- **Scrolling goes through `Screen`** (or `useKeyboardSpace` for a list). Android draws the
  keyboard over the app, and a plain `ScrollView` would hide the lower fields behind it.
- **`withPageTitle` must return the same structure on every render**, or React rebuilds the
  screen and loses its state.
- **Web pages are built ahead of time on a screen of width 0**, and browsers keep the styles
  they get. A size that depends on the window width must also come out right for 0.
- **Text grows with the system's text size**, up to 2x on Android, and a larger display size
  narrows the same phone to 320 wide. Check both together. Boxes with a fixed size have to allow
  for it with `fontScale`, as the tab bar and `DetailRows` do. In a row that wraps, `flex: 1` lets
  the other items squeeze a text to nothing. Examples go in a field's `hint`, because Android cuts
  off a long placeholder.
- **A text directly in a row that wraps needs `alignItems: 'flex-start'` on the row**, as in
  `DetailRows`. With the default, Android can leave an empty line below it on some screen densities.
- **Don't use `selectTextOnFocus`.** Android and the web select a moment too late, and the second
  digit then replaces the first one.
- **Tests have no internet**: `jest/setup.js` makes every request fail. The ones that need the
  reference rates call `mockCentralBank` from `jest/central-bank.js`.
- **Every icon file shows the drawing in `assets/images/icon.svg`**: `icon`, both `android-icon-*`,
  `splash-icon` and `favicon`. Android cuts its two down to the middle two thirds, so the coin is
  smaller in them. The background is the light theme's `primary`, repeated in `app.json`.
- Components are small and presentational; state/persistence lives in screens, context, or
  `storage/`. Files are kebab-case; the `@/` alias maps to `src/`.

## Calculation model notes

`core/calc.ts` implements the PRD §5.2 formulas, and `calc.test.ts` covers all of its
reference cases. Reference trace (case 2: Brazil, CDB, cash 1808.04 / total 1903.20 / 12 mo /
14.75%): implicit yearly 10.01%, break-even 12.58%, final balances 123.43 (installments) and
106.74 (cash), net advantage 16.69 → **Pay Installments**, a near-tie.

- Rates reach the engine as effective yearly rates. Argentina quotes a TNA, which
  `core/evaluate.ts` converts in both directions.
- The red-row highlight (`isNegative`) marks months when the money has already run out. The
  only valid inputs that reach it are long plans with almost no interest under Italy's stamp
  duty, as in `report.test.ts`.

## Adding a currency

`src/core/offered.ts` decides which currencies people can choose. It is a single list:

```ts
export const OFFERED_CURRENCIES: CurrencyCode[] = ['BRL'];
```

The app can already calculate in `BRL`, `USD`, `EUR`, `GBP` and `ARS`. Once one of them is in the
list, everything else appears by itself: the selectors in the form and in Settings, the history
filter and the countries in About. The work is in making sure that its rules are still right.

Taking a code out of the list hides the currency again. Its saved calculations still open and can be
edited, and whoever had it as the default currency goes back to reais.

### One the app already knows

1. **Check the tax rules** of every country that uses it against the sources in PRD §5.2.3. For
   `GBP`, also confirm that the savings rates from April 6, 2027 became law. On December 29, 2026
   they were still a bill.
2. **Put what changed in `core/tax-rules.ts`.** Keep the old rates and add the new ones with the date
   they start, as `UK_SAVINGS_RATES` does, because a saved calculation is rebuilt with the rules of
   its day. Cover the new rates in `core/calc.test.ts`.
3. **Set `TAX_RULES_CHECKED_ON`**, in the same file, to the day of the check. About shows that date
   for every country offered, so check Brazil's rules too.
4. **Add the code to `OFFERED_CURRENCIES`**, e.g. `['BRL', 'USD']`. Keep `BRL`, which is the default.
   The order on the screens comes from `CURRENCY_CODES` in `utils/currencies.ts`. People type the
   yearly rate, because only Brazil has a reference rate (see below).
5. **Update the tests that expect only reais.** They fail once the list has another currency: "only
   offers reais…" and "still opens and edits a calculation saved in another currency" in
   `app.test.tsx` and, for `USD`, "…not a currency that is no longer offered" in `storage.test.ts`.
   `app.currencies.test.tsx` has its own list with all five currencies and stays as it is.
6. **Update the texts that say the app only works in reais**: README.md, the PRD and, in this file,
   "Conventions" and "Out of scope / future".

### A new one

Do this before the steps above:

1. `core/types.ts`: add the currency to `CurrencyCode` and its country to `Country`.
2. `core/tax-rules.ts`: add the country to `COUNTRIES`, with its currency and its investments, the
   default one first. `flat`, `aboveAllowance` and `interestTax` make rules for interest that is
   taxed as it is earned. For tax on withdrawals, follow `BR_REGRESSIVE`. Set `quotesNominalRate`
   only if the banks quote a nominal rate for 30-day deposits, as in Argentina.
3. `utils/currencies.ts`: add the currency to `CURRENCY_CODES`. No test or type check notices if it
   is missing, but the currency wouldn't show up anywhere.
4. `i18n/locales/pt-BR.json` and `en.json`: add the names of the country and its investments, and the
   hint for the rate field. `i18n.test.ts` lists the ones that are missing.
5. `utils/parse.ts`: add the symbol to `PASTED_SYMBOLS`, so that a pasted price is understood.
6. `core/calc.test.ts`: add reference cases calculated outside the app.

Some cases need more than data:

- **A tax question that no country asks yet**: once it is in `TaxAnswers`, `tsc` points to three of
  the places to change. It can't point to `TaxForm`, `taxFormOf`, `validateTaxes`, `COMPLETE_ANSWERS`
  in `storage/settings.ts` or `taxText` in `utils/report.ts`.
- **A second country for a currency other than `EUR`**: the form and Settings only ask for the
  country with `EUR`.
- **A currency without two decimals**, such as `JPY`: the engine compares amounts to the cent.
- **A symbol that the PDF fonts lack**, such as ₹: the PDF would leave it out.
- **A reference rate**, which is optional: add a `ReferenceCode` in `core/reference-rates.ts` with
  the investments it fits, its texts under `input.reference` and `input.useReference`, and its
  source in `storage/reference-rates.ts`. That file only reads answers of the Central Bank of
  Brazil. Update `about.rates` and `settings.dataHint` too, which say what the app uses the
  internet for.

## PDF export

`utils/pdf.ts` uses `pdf-lib`, which gives the same file on every platform. Its web bundle
breaks with the `tslib` 1 it asks for, so `package.json` has an `overrides` entry for version 2.
Keep it when updating dependencies. The PDF uses the standard PDF fonts, which have no emoji or
non-Latin letters, so those are left out of names.

## Out of scope / future

Store submission (Play/App Store) is still to be done. The app's id, the same on Android and iOS,
can't change any more once the app is published. PRD §3.2 lists what is out of scope for good, and
§3.3 what waits for a future version, such as the other currencies. "Adding a currency" has the
steps for them. English as the active language also waits (PRD §9). Comparing saved calculations
with each other isn't planned: each one is about a product and already compares its offers.
