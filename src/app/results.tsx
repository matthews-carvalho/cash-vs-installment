import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ComparisonOptions } from '@/components/comparison-options';
import { DetailRows } from '@/components/detail-rows';
import { InputsCard } from '@/components/inputs-card';
import { Notice } from '@/components/notice';
import { AmortizationSection, OfferResultCard, TaxLine } from '@/components/offer-result';
import { ResultCard } from '@/components/result-card';
import { SaveDialog } from '@/components/save-dialog';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCalculator } from '@/context/calculator-context';
import { evaluateComparison, evaluateOffer, isComparison } from '@/core/evaluate';
import type { Calculation, SavedCalculation } from '@/core/types';
import type { Section } from '@/core/validate';
import { useTheme } from '@/hooks/use-theme';
import { findCalculation, newId, saveCalculation } from '@/storage/repository';
import { exportPdf, shareImage } from '@/utils/export';
import { formatDateTime } from '@/utils/format';
import { comparisonHeadline, noticesOf, offerName, rateRow } from '@/utils/report';

/**
 * Shows the current calculation or, with `id`, a saved one in read-only mode. `offer`, a position
 * in the list, opens one offer of a comparison on its own.
 */
export default function ResultsScreen() {
  const { t } = useTranslation();
  const { id: savedId, offer } = useLocalSearchParams<{ id?: string; offer?: string }>();
  const { current, startNew } = useCalculator();
  const [saved, setSaved] = useState<SavedCalculation | null>();

  useEffect(() => {
    if (savedId) findCalculation(savedId).then(setSaved);
  }, [savedId]);

  const newCalculation = () => {
    startNew();
    router.dismissTo('/');
  };

  const shown = savedId ? saved && { id: savedId, calculation: saved } : current;
  if (!shown) {
    return (
      <View style={styles.empty}>
        <Stack.Screen options={{ title: t('results.title') }} />
        {shown === undefined ? (
          <ActivityIndicator />
        ) : (
          <>
            <ThemedText themeColor="textSecondary">{t('results.none')}</ThemedText>
            <Button title={t('common.newCalculation')} onPress={newCalculation} />
          </>
        )}
      </View>
    );
  }

  const source = shown.calculation;
  const index = Number(offer);
  return (
    <Results
      id={shown.id}
      source={source}
      offerIndex={isComparison(source) && source.offers[index] ? index : undefined}
      saved={savedId ? (saved ?? undefined) : undefined}
      onNewCalculation={newCalculation}
    />
  );
}

interface ResultsProps {
  /** The id that the calculation has in the history, or will have once it is saved. */
  id: string;
  /** The whole calculation, which "edit" loads into the form. */
  source: Calculation;
  /** Shows only this offer of a comparison. */
  offerIndex?: number;
  /** Set in read-only mode. */
  saved?: SavedCalculation;
  onNewCalculation: () => void;
}

function Results({ id, source, offerIndex, saved, onNewCalculation }: ResultsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { load, continueAs } = useCalculator();
  /** While saving: the saved version of this calculation, or `null` if there is none. */
  const [previous, setPrevious] = useState<SavedCalculation | null>();
  const [status, setStatus] = useState<'saved' | 'updated'>();
  const [exportFailed, setExportFailed] = useState(false);
  const shareRef = useRef<View>(null);

  const calculation =
    offerIndex === undefined ? source : { ...source, offers: [source.offers[offerIndex]] };
  const comparison = isComparison(calculation) ? evaluateComparison(calculation) : null;
  const result = comparison ? null : evaluateOffer(calculation);
  const name = [saved?.name, offerIndex === undefined ? null : offerName(source, offerIndex)]
    .filter(Boolean)
    .join(', ');

  const backToForm = (openSections: Section[]) => {
    load(source, id, openSections);
    router.dismissTo('/');
  };
  // One offer of a comparison is always saved apart. In its place, it would erase the others.
  const isWhole = offerIndex === undefined;
  const openSaveDialog = async () => setPrevious(isWhole ? await findCalculation(id) : null);
  const save = async (newName: string, isUpdate: boolean) => {
    const entryId = isWhole && (isUpdate || !previous) ? id : newId();
    try {
      await saveCalculation(calculation, newName, entryId);
    } catch {
      return false;
    }
    if (isWhole && entryId !== id) continueAs(entryId);
    setPrevious(undefined);
    setStatus(isUpdate ? 'updated' : 'saved');
    return true;
  };
  const run = (action: () => Promise<void>) => async () => {
    setExportFailed(false);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setExportFailed(true);
    }
  };
  const onChangeTax = saved ? undefined : () => backToForm(['advanced']);

  return (
    <Screen hasTabBar={false}>
      <Stack.Screen
        options={{ title: name || t(comparison ? 'comparison.title' : 'results.title') }}
      />
      {saved ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.readOnly', { date: formatDateTime(saved.savedAt) })}
        </ThemedText>
      ) : null}

      {/* This part is also the shared image, so it holds everything the image needs. */}
      <View
        ref={shareRef}
        collapsable={false}
        style={[styles.shared, { backgroundColor: theme.background }]}>
        {comparison ? (
          <ComparisonCard
            calculation={calculation}
            comparison={comparison}
            onChangeTax={onChangeTax}
          />
        ) : null}
        {result ? (
          <OfferResultCard calculation={calculation} result={result} onChangeTax={onChangeTax} />
        ) : null}
        {noticesOf(calculation, comparison ?? result!).map((notice) => (
          <Notice key={notice.text} {...notice} />
        ))}
        {comparison ? (
          <ComparisonOptions
            calculation={calculation}
            comparison={comparison}
            onOpenOffer={(index) =>
              router.push({
                pathname: '/results',
                params: { offer: String(index), ...(saved && { id: saved.id }) },
              })
            }
          />
        ) : (
          <InputsCard calculation={calculation} />
        )}
        <ThemedText type="small" themeColor="textSecondary" style={styles.disclaimer}>
          {t('common.appName')}
          {'\n'}
          {t('common.estimateOnly')}
        </ThemedText>
      </View>

      {result ? <AmortizationSection calculation={calculation} result={result} /> : null}

      <View style={styles.actions}>
        {saved ? null : status ? (
          <ThemedText
            type="smallBold"
            themeColor="success"
            style={styles.status}
            accessibilityLiveRegion="polite">
            {t(status === 'updated' ? 'results.updated' : 'results.saved')}
          </ThemedText>
        ) : (
          <Button title={t('common.save')} icon="save" onPress={openSaveDialog} />
        )}
        {exportFailed ? (
          <ThemedText
            type="smallBold"
            themeColor="danger"
            style={styles.status}
            accessibilityLiveRegion="polite">
            {t('results.exportFailed')}
          </ThemedText>
        ) : null}
        <Button
          title={t(Platform.OS === 'web' ? 'common.downloadImage' : 'common.shareImage')}
          icon="share"
          variant="secondary"
          onPress={run(() => shareImage(shareRef, calculation, name || undefined))}
        />
        <Button
          title={t('common.exportPdf')}
          icon="export"
          variant="secondary"
          onPress={run(() => exportPdf(calculation, name || undefined))}
        />
        {saved ? (
          <Button
            title={t('common.edit')}
            icon="edit"
            variant="secondary"
            onPress={() => backToForm([])}
          />
        ) : null}
        <Button title={t('common.newCalculation')} variant="ghost" onPress={onNewCalculation} />
      </View>

      {previous === undefined ? null : (
        <SaveDialog previous={previous} onSave={save} onCancel={() => setPrevious(undefined)} />
      )}
    </Screen>
  );
}

function ComparisonCard({
  calculation,
  comparison,
  onChangeTax,
}: {
  calculation: Calculation;
  comparison: ReturnType<typeof evaluateComparison>;
  onChangeTax?: () => void;
}) {
  const { title, wayToPay, subtitle } = comparisonHeadline(calculation, comparison);

  return (
    <ResultCard
      decision={comparison.decision}
      title={title}
      detail={wayToPay}
      subtitle={subtitle}>
      <DetailRows rows={[rateRow(calculation)]} />
      <TaxLine calculation={calculation} onPress={onChangeTax} />
    </ResultCard>
  );
}

const styles = StyleSheet.create({
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  // The padding is the margin of the image. On screen, the negative margin cancels it.
  shared: { gap: Spacing.three, padding: Spacing.three, margin: -Spacing.three },
  disclaimer: { textAlign: 'center' },
  actions: { gap: Spacing.two },
  status: { textAlign: 'center', padding: Spacing.two },
});
