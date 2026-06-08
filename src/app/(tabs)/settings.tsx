import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { OptionChips } from '@/components/option-chips';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import type { CurrencyCode } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import type { ThemePreference } from '@/storage/settings';
import { clearHistory } from '@/storage/repository';
import { CURRENCIES, CURRENCY_CODES } from '@/utils/currencies';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings, setDefaultCurrency, setThemePreference } = useSettings();
  const [clearVisible, setClearVisible] = useState(false);

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.content}>
      <Card>
        <ThemedText type="smallBold">{t('settings.defaultCurrency')}</ThemedText>
        <OptionChips<CurrencyCode>
          value={settings.defaultCurrency}
          onChange={setDefaultCurrency}
          options={CURRENCY_CODES.map((c) => ({ value: c, label: `${CURRENCIES[c].symbol} ${c}` }))}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {t('settings.defaultCurrencyHint')}
        </ThemedText>
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('settings.theme')}</ThemedText>
        <OptionChips<ThemePreference>
          scroll={false}
          value={settings.themePreference}
          onChange={setThemePreference}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
      </Card>

      <Card>
        <ThemedText type="smallBold">{t('settings.dataManagement')}</ThemedText>
        <Button
          title={t('settings.clearHistory')}
          variant="danger"
          icon="trash"
          onPress={() => setClearVisible(true)}
        />
      </Card>

      <ConfirmDialog
        visible={clearVisible}
        title={t('history.clearAllTitle')}
        message={t('history.clearAllMessage')}
        confirmLabel={t('history.clearAll')}
        destructive
        onConfirm={async () => {
          await clearHistory();
          setClearVisible(false);
        }}
        onCancel={() => setClearVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
