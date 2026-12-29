# CLAUDE.md

Guidance for working in this repository.

## What this is

**Cash vs. Installments** — an Expo (React Native) + Expo Router + TypeScript app that
tells a consumer whether paying **cash** or **in installments** is better, by comparing the
money each option leaves on the day of the last installment, after the tax on what the money
earned meanwhile. It also compares two stores' offers for the same product. Mobile-first,
runs on Android/iOS/web from one codebase. Fully offline, no account, all data on-device.
Primary language pt-BR; English bundle ready.

The spec is `docs/CashVsInstallments_PRD_v1.5.md`. It replaces the older versions and the
spreadsheet next to it wherever they disagree (PRD §11). One decision is newer than the PRD: since
December 29, 2026 the app offers only reais, although the PRD describes five currencies.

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
                       # (?id=…), or one offer of a comparison (?offer=0|1)
    +html.tsx          # page around the web app; registers the service worker
    +not-found.tsx     # unknown addresses go to the calculator
  core/                # PURE domain logic, no React Native imports
    calc.ts            # the calculation engine (PRD §5.2) — single source of truth
    tax-rules.ts       # countries, investments and their taxes (PRD §5.2.3), by date
    offered.ts         # the currencies people can choose: only BRL for now
    evaluate.ts        # runs the engine for a Calculation, with its country's rule and rate
    form.ts            # the input form as typed, and what each change does to the other fields
    validate.ts        # form -> Calculation or i18n error keys; also checks stored calculations
    types.ts           # Calculation, Offer, SavedCalculation, …
  storage/             # AsyncStorage (localStorage on web)
    repository.ts      # history CRUD and the current calculation; tolerates corrupt/missing data
    settings.ts        # theme, default currency and default options of each country
  context/
    settings-context.tsx    # SettingsProvider: loads settings, exposes resolvedScheme
    calculator-context.tsx  # CalculatorProvider: the form and the current calculation
  hooks/
    use-theme.ts            # returns active Colors set, honoring the manual theme override
    use-keyboard-space.ts   # keeps the field being typed in above the keyboard
  components/          # reusable UI (Screen, ResultCard, DataTable, dialogs, Button, …)
  i18n/                # i18next init + locales/{pt-BR,en}.json
  utils/
    report.ts          # every text and figure of a result, shared by the screens, PNG and PDF
    format.ts          # numbers, money and dates (Intl); parse.ts reads typed numbers
    pdf.ts             # draws the PDF; export.ts shares files on phones, export.web.ts downloads
  constants/theme.ts   # Colors (light/dark), Spacing, Fonts
  app.test.tsx         # the main flows, through the real routes
  app.currencies.test.tsx  # what the screens show only when several currencies are offered
scripts/make-offline.mjs  # adds the service worker to the web build
```

Data flow: the **Input screen** edits the form in `CalculatorContext`. Calculate runs
`core/validate`, stores the `Calculation` in the context and on the device, and opens
**Results**, which evaluates it with `core/evaluate` and renders it with `utils/report`. The
values never go in the URL (PRD NFR-03), only the id of a saved entry. Saving writes a
`SavedCalculation` through `storage/repository`; **History** reads it back and can reopen a
result read-only or load it back into the form.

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
- **Only reais are offered, but every currency still works.** `core/offered.ts` decides. A
  selector with a single option isn't shown, and a saved calculation in another currency still
  opens and can be edited. Keep the other countries' rules, texts and tests in the code.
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

## PDF export

`utils/pdf.ts` uses `pdf-lib`, which gives the same file on every platform. Its web bundle
breaks with the `tslib` 1 it asks for, so `package.json` has an `overrides` entry for version 2.
Keep it when updating dependencies. The PDF uses the standard PDF fonts, which have no emoji or
non-Latin letters, so those are left out of names.

## Out of scope / future

Store submission (Play/App Store) is still to be done. The app's id, the same on Android and iOS,
can't change any more once the app is published. PRD §3.2 lists what is out of scope for good, and
§3.3 what waits for a future version, such as English as the active language.

The other currencies also wait for a future version. Before adding one to `core/offered.ts`, check
the tax rules of its countries again. For GBP, confirm that the savings rates from April 6, 2027
became law: on December 29, 2026 they were still a bill (PRD §5.2.3).
