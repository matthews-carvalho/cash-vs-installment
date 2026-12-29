import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountryDefaultsFields } from '@/components/country-defaults';
import { OptionChips } from '@/components/option-chips';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Collapsible } from '@/components/ui/collapsible';
import { useSettings } from '@/context/settings-context';
import { EURO_COUNTRIES, OFFERED_COUNTRIES, countryOf } from '@/core/tax-rules';
import type { Country } from '@/core/types';
import { clearHistory } from '@/storage/repository';
import type { ThemePreference } from '@/storage/settings';
import { currencyChoices } from '@/utils/currencies';
import { currencySymbol } from '@/utils/format';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const { defaultCurrency, defaultEuroCountry, themePreference } = settings;
  const [chosenCountry, setChosenCountry] = useState<Country | null>(null);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const currencies = currencyChoices();

  // Starts with the country new calculations use.
  const country = chosenCountry ?? countryOf(defaultCurrency) ?? defaultEuroCountry ?? 'BR';
  const countryOptions = (codes: Country[]) =>
    codes.map((code) => ({ value: code, label: t(`countries.${code}`) }));

  return (
    <Screen>
      {currencies.length > 1 ? (
        <Card>
          <OptionChips
            label={t('settings.defaultCurrency')}
            value={defaultCurrency}
            onChange={(currency) => update({ defaultCurrency: currency })}
            options={currencies.map((code) => {
              const symbol = currencySymbol(code);
              return { value: code, label: symbol === code ? code : `${symbol} ${code}` };
            })}
            hint={t('settings.defaultCurrencyHint')}
          />
          {countryOf(defaultCurrency) === null ? (
            <OptionChips
              label={t('settings.defaultEuroCountry')}
              value={defaultEuroCountry}
              onChange={(code) => update({ defaultEuroCountry: code })}
              options={countryOptions(EURO_COUNTRIES)}
            />
          ) : null}
        </Card>
      ) : null}

      <Collapsible
        title={t('settings.countryDefaults')}
        summary={t('settings.countryDefaultsHint')}>
        {OFFERED_COUNTRIES.length > 1 ? (
          <OptionChips
            label={t('input.country')}
            value={country}
            onChange={setChosenCountry}
            options={countryOptions(OFFERED_COUNTRIES)}
          />
        ) : null}
        <CountryDefaultsFields key={country} country={country} />
      </Collapsible>

      <Card>
        <OptionChips<ThemePreference>
          label={t('settings.theme')}
          value={themePreference}
          onChange={(preference) => update({ themePreference: preference })}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('settings.data')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.dataHint')}
        </ThemedText>
        <Button
          title={t('settings.clearHistory')}
          variant="danger"
          icon="trash"
          onPress={() => setClearing(true)}
        />
        {cleared ? (
          <ThemedText type="smallBold" themeColor="success" accessibilityLiveRegion="polite">
            {t('settings.historyCleared')}
          </ThemedText>
        ) : null}
      </Card>

      <ConfirmDialog
        visible={clearing}
        title={t('history.clearAllTitle')}
        message={t('history.clearAllMessage')}
        confirmLabel={t('history.clearAll')}
        onConfirm={async () => {
          setClearing(false);
          await clearHistory();
          setCleared(true);
        }}
        onCancel={() => setClearing(false)}
      />
    </Screen>
  );
}
