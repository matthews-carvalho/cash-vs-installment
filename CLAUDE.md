# CLAUDE.md

Guidance for working in this repository.

## What this is

**Cash vs. Installments** — an Expo (React Native) + Expo Router + TypeScript app that
tells a consumer whether paying **cash** or **in installments** is better, by comparing
the implicit interest of an installment plan against the compound return the same money
would earn if invested. Mobile-first, runs on Android/iOS/web from one codebase. Fully
offline, no account, all data on-device. Primary language pt-BR; English bundle ready.

The spec lives in the user's PRD: `~/Documents/CashVsInstallments_PRD_v1.2.docx`.

## Environment — read this first

The machine's **default Node is 14, which is too old for Expo**. Always select Node 22
via nvm before running anything:

```bash
nvm use 22        # version pinned in .nvmrc
```

## Commands

```bash
npm test                          # Jest — calculation engine unit tests
npx tsc --noEmit                  # type check (excludes *.test.* — those run via Jest)
npm run web | android | ios       # start the app on a platform
npm start                         # Expo dev server (pick platform interactively)
npx expo export --platform web    # production web bundle; also validates SSR of every route
```

Run `npx tsc --noEmit` and `npm test` before considering a change done.

## Architecture

```
src/
  app/                 # Expo Router file-based routes
    _layout.tsx        # root: GestureHandlerRootView > SettingsProvider > Stack
    (tabs)/            # bottom tabs: index (Calculate), history, settings, about
    results.tsx        # pushed screen; also renders read-only history detail (readOnly param)
  core/                # PURE domain logic, no React Native imports
    calc.ts            # the calculation engine (PRD §5.2) — single source of truth
    types.ts           # CalcInput, CalcResult, AmortizationRow, SavedCalculation, …
    validate.ts        # form validation -> CalcInput, returns i18n error keys
  storage/             # AsyncStorage (localStorage on web)
    repository.ts      # history CRUD; tolerates corrupt/missing data
    settings.ts        # theme preference + default currency persistence
  context/
    settings-context.tsx  # SettingsProvider: loads settings, exposes resolvedScheme
  hooks/use-theme.ts   # returns active Colors set, honoring the manual theme override
  components/          # reusable UI (SummaryCard, AmortizationTable, dialogs, Button, …)
  i18n/                # i18next init + locales/{pt-BR,en}.json
  utils/               # currencies, format (Intl), parse (locale-tolerant), export (PDF/PNG)
  constants/theme.ts   # Colors (light/dark), Spacing, Fonts
```

Data flow: **Input screen** validates with `core/validate`, then navigates to
`results` passing the four inputs + currency as route params. **Results** recomputes via
`core/calc` (it is stateless w.r.t. navigation) and renders. Saving writes a
`SavedCalculation` through `storage/repository`; **History** reads it back and can reopen
a result read-only or load it back into the form.

## Conventions

- **All user-facing strings go through i18n** (`useTranslation` / `t('…')`). Add keys to
  both `pt-BR.json` and `en.json`. Don't hardcode display text in components.
- **One engine.** Any calculation must come from `core/calc.ts`. The About screen's worked
  example calls the same function — don't duplicate the math.
- **Theming via `useTheme()`** + `ThemedText`/`ThemedView`; never hardcode hex colors in
  screens (define semantic colors in `constants/theme.ts`). Light and dark must stay at parity.
- **Currency is per-calculation**, symbol-only (no FX conversion). Format through
  `utils/format.ts` (Intl), never manual string concatenation.
- Components are small and presentational; state/persistence lives in screens, context, or
  `storage/`. Files are kebab-case; the `@/` alias maps to `src/`.

## Calculation model notes

`core/calc.ts` implements the PRD formulas verbatim. Reference trace
(cash 2000 / total 2400 / 10 mo / 12%): implicit yearly ≈ 24.46%, final invested ≈ 132.59,
net advantage ≈ −267.41 → **Pay Cash**. With `monthly = total/months` and a non-negative
rate the invested balance never goes negative during the term, so the red-row highlight
(`isNegative`) is a defensive visual rule, not a state reachable by valid inputs — keep it,
but don't write tests that require it to trigger.

## Out of scope / future

Store submission (Play/App Store, EAS), a logo for the PDF header, English as the active
language (v1.1), and an investment-growth chart are intentionally deferred.
