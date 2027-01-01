# Cash vs. Installments

A mobile-first financial utility that helps consumers decide whether to **pay cash**
or **pay in installments** for a purchase. It simulates both options for someone who has
the money today, including the tax on what the money earns meanwhile, and recommends the
one that leaves more at the end. It can also compare offers for the same product, from as many
stores as you want. The yearly return comes filled in with a current rate from the Central Bank of
Brazil, and you can type your own.

It works in reais, with Brazil's investments and tax rules. The code also has the rules of the
United States, the United Kingdom, Argentina and the euro countries, for a future version.

Built with **Expo (React Native) + Expo Router + TypeScript**. One codebase targets
Android, iOS, and the web. It needs no account and works offline; all data stays on the
device. Primary language is Portuguese (pt-BR), with an English bundle ready.

## Download

**[Baixar para Android · Download for Android](https://github.com/matthews-carvalho/cash-vs-installment/releases/latest)**

For 64-bit phones with Android 7 or newer. The page explains, in Portuguese, how to install and
update the app.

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
npm test           # Jest — engine, form, storage, texts and the main screen flows
npx tsc --noEmit   # TypeScript type check
```

## Building for the web

```bash
npm run build:web  # static site in dist/, ready for any web host
```

The site works offline after the first visit, when served over HTTPS or from localhost.

## Building for Android

Makes an APK that can be installed directly on a phone. It needs JDK 17 (`JAVA_HOME`) and the
Android SDK (`ANDROID_HOME`); Gradle downloads what is missing in it, about 2 GB.

```bash
npx expo prebuild --platform android   # writes android/, which is not in git
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
$ANDROID_HOME/build-tools/36.0.0/apksigner sign --ks <your key> \
  --out cash-vs-installments.apk app/build/outputs/apk/release/app-release.apk
adb install -r cash-vs-installments.apk
```

- Before building a new version, raise `version` and `android.versionCode` in `app.json`.
- Sign every version with the same key. Android refuses an update signed with another one, and
  uninstalling the app deletes its history.
- `prebuild` also changes the `android` and `ios` scripts in `package.json`. Discard that change.

## Project structure

```
src/
  app/                 # Expo Router routes
    (tabs)/            # Calculate · History · Settings · About
    results.tsx        # result screen (also saved results and single offers of a comparison)
  core/                # pure domain logic: engine, tax rules, form and validation
  storage/             # AsyncStorage repository (history), settings and reference rates
  context/             # settings, and the form with the current calculation
  components/          # reusable UI
  i18n/                # i18next setup + pt-BR / en locale bundles
  utils/               # formatting, parsing, report texts, PDF/PNG export
```

## Calculation model

The engine in `src/core/calc.ts` implements the PRD §5.2. It simulates investing the full
installment amount and withdrawing each installment, with its tax, from that investment.
Paying cash invests what is left of the same money. On the day of the last installment, the
option with more money wins. The app also shows the break-even rate: the yearly return above
which paying in installments wins.

Offers are compared by what each would cost in today's money. The **About** screen shows a fully
worked example computed by the same engine.

The yearly return that the app fills in is the effective Selic, practically the same as the CDI, or
the average return of a savings account (poupança). `src/storage/reference-rates.ts` gets both from
the [open data of the Central Bank of Brazil](https://dadosabertos.bcb.gov.br), under the ODbL
license, at most once a day. The app uses the internet for nothing else.

The tax rules are in `src/core/tax-rules.ts`, and `src/core/offered.ts` lists the currencies the
app offers. Results are estimates, not financial or tax advice.
