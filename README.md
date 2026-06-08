# Cash vs. Installments

A mobile-first financial utility that helps consumers decide whether to **pay cash**
or **pay in installments** for a purchase. It compares the interest implicitly
embedded in an installment plan against the compound return the same money would
earn if invested — and gives a clear recommendation.

Built with **Expo (React Native) + Expo Router + TypeScript**. One codebase targets
Android, iOS, and the web. Fully offline, no account required; all data stays on the
device. Primary language is Portuguese (pt-BR), with an English bundle ready for v1.1.

## Requirements

- **Node 22** (the default Node 14 is too old for Expo). With `nvm`:
  ```bash
  nvm use 22   # see .nvmrc
  ```

## Getting started

```bash
nvm use 22
npm install
npm run web        # or: npm run android / npm run ios / npm start
```

## Testing

```bash
npm test           # Jest — calculation engine unit tests
npx tsc --noEmit   # TypeScript type check
npx expo export --platform web   # production web bundle (also validates SSR)
```

## Project structure

```
src/
  app/                 # Expo Router routes
    (tabs)/            # Calculate · History · Settings · About
    results.tsx        # pushed result screen (also read-only history detail)
  core/                # pure calculation engine (calc.ts) + types + validation
  storage/             # AsyncStorage repository (history) + settings
  context/             # SettingsProvider (theme override + default currency)
  components/          # reusable UI (SummaryCard, AmortizationTable, dialogs, …)
  i18n/                # i18next setup + pt-BR / en locale bundles
  utils/               # currency, formatting, parsing, PDF/PNG export
```

## Calculation model

The engine in `src/core/calc.ts` implements the spreadsheet model exactly
(see the PRD §5.2). It simulates investing the full installment amount, paying each
installment from that investment, and compares the leftover balance against the
installment's extra cost. The **About** screen shows a fully worked example computed
by the same engine.
