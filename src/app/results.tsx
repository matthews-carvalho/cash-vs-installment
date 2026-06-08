import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AmortizationTable } from '@/components/amortization-table';
import { Button } from '@/components/button';
import { PromptDialog } from '@/components/prompt-dialog';
import { SummaryCard } from '@/components/summary-card';
import { ThemedText } from '@/components/themed-text';
import { Collapsible } from '@/components/ui/collapsible';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { calculate } from '@/core/calc';
import type { CurrencyCode } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { addCalculation } from '@/storage/repository';
import { isCurrencyCode } from '@/utils/currencies';
import { exportPdf, shareSummaryPng } from '@/utils/export';

export default function ResultsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const params = useLocalSearchParams<{
    cash: string;
    total: string;
    months: string;
    rate: string;
    currency: string;
    name?: string;
    readOnly?: string;
  }>();

  const cashPrice = Number(params.cash);
  const totalInstallment = Number(params.total);
  const numberOfMonths = Number(params.months);
  const yearlyInterestRate = Number(params.rate);
  const currency: CurrencyCode = isCurrencyCode(params.currency) ? params.currency : 'BRL';
  const readOnly = params.readOnly === '1';

  const valid =
    [cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate].every(Number.isFinite) &&
    cashPrice > 0 &&
    totalInstallment > 0 &&
    numberOfMonths >= 2;

  const result = useMemo(
    () =>
      valid
        ? calculate({ cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate })
        : null,
    [valid, cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate],
  );

  const [saveVisible, setSaveVisible] = useState(false);
  const [saved, setSaved] = useState(false);
  const summaryRef = useRef<View>(null);

  const inputs = { cashPrice, totalInstallment, numberOfMonths, yearlyInterestRate };

  const onShare = async () => {
    if (!result) return;
    try {
      await shareSummaryPng(summaryRef);
    } catch {
      // User dismissed the share sheet or capture failed — nothing to do.
    }
  };

  const onExport = async () => {
    if (!result) return;
    try {
      await exportPdf({ name: params.name, result, currency, inputs });
    } catch {
      // Export cancelled or unavailable.
    }
  };

  const onSave = async (name: string) => {
    if (!result) return;
    await addCalculation({
      name,
      currency,
      cashPrice,
      totalInstallment,
      numberOfMonths,
      yearlyInterestRate,
      decision: result.decision,
      netAdvantage: result.netAdvantage,
    });
    setSaveVisible(false);
    setSaved(true);
  };

  const headerTitle = readOnly && params.name ? params.name : t('results.title');

  if (!result) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ title: t('results.title') }} />
        <ThemedText type="default" themeColor="textSecondary">
          {t('input.errors.invalidNumber')}
        </ThemedText>
        <Button title={t('common.newCalculation')} onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Stack.Screen options={{ title: headerTitle, headerTintColor: theme.text }} />
      <ScrollView contentContainerStyle={styles.content}>
        {readOnly ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('results.readOnlyBadge')}
          </ThemedText>
        ) : null}

        <View ref={summaryRef} collapsable={false} style={{ backgroundColor: theme.background }}>
          <SummaryCard result={result} currency={currency} />
        </View>

        <Collapsible title={t('results.amortizationTitle')}>
          <AmortizationTable rows={result.amortization} currency={currency} />
        </Collapsible>

        <View style={styles.actions}>
          {!readOnly &&
            (saved ? (
              <ThemedText type="smallBold" themeColor="success" style={styles.savedNote}>
                {t('results.saved')}
              </ThemedText>
            ) : (
              <Button title={t('common.save')} icon="save" onPress={() => setSaveVisible(true)} />
            ))}
          <View style={styles.shareRow}>
            {Platform.OS !== 'web' && (
              <Button
                title={t('common.share')}
                icon="share"
                variant="secondary"
                onPress={onShare}
                style={styles.flexBtn}
              />
            )}
            <Button
              title={t('common.export')}
              icon="export"
              variant="secondary"
              onPress={onExport}
              style={styles.flexBtn}
            />
          </View>
          <Button
            title={t('common.newCalculation')}
            variant={readOnly ? 'primary' : 'ghost'}
            onPress={() => router.back()}
          />
        </View>
      </ScrollView>

      <PromptDialog
        visible={saveVisible}
        title={t('results.saveTitle')}
        placeholder={t('results.saveNamePlaceholder')}
        onSubmit={onSave}
        onCancel={() => setSaveVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  actions: { gap: Spacing.two },
  shareRow: { flexDirection: 'row', gap: Spacing.two },
  flexBtn: { flex: 1 },
  savedNote: { textAlign: 'center', paddingVertical: Spacing.three },
});
