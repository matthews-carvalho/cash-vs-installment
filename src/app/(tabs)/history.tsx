import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateField } from '@/components/date-field';
import { HistoryItem } from '@/components/history-item';
import { IconButton } from '@/components/icon-button';
import { OptionChips } from '@/components/option-chips';
import { screenStyles } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Collapsible } from '@/components/ui/collapsible';
import { Spacing } from '@/constants/theme';
import { useCalculator } from '@/context/calculator-context';
import type { CurrencyCode, Decision, SavedCalculation } from '@/core/types';
import { useKeyboardSpace } from '@/hooks/use-keyboard-space';
import { useTheme } from '@/hooks/use-theme';
import { clearHistory, deleteCalculation, loadHistory } from '@/storage/repository';
import { currencyChoices } from '@/utils/currencies';
import { parseDate } from '@/utils/date';
import { filterHistory } from '@/utils/filter';

type Choice<T> = T | 'ALL';

export default function HistoryScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { load } = useCalculator();
  const { fontScale } = useWindowDimensions();
  const list = useRef<FlatList>(null);
  const { keyboardHeight, scrollProps } = useKeyboardSpace((offset) =>
    list.current?.scrollToOffset({ offset }),
  );

  /** `null` until storage has been read. */
  const [entries, setEntries] = useState<SavedCalculation[] | null>(null);
  const [query, setQuery] = useState('');
  const [decision, setDecision] = useState<Choice<Decision>>('ALL');
  const [currency, setCurrency] = useState<Choice<CurrencyCode>>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [deleting, setDeleting] = useState<SavedCalculation | null>(null);
  const [clearing, setClearing] = useState(false);

  // Runs again whenever the tab gets focus, to show what was saved in the meantime.
  useFocusEffect(
    useCallback(() => {
      loadHistory().then(setEntries);
    }, []),
  );

  const currencies = currencyChoices(entries?.map((entry) => entry.currency));
  const decisionLabels = { CASH: t('results.payCash'), INSTALLMENTS: t('results.payInstallments') };
  const from = parseDate(dateFrom);
  const to = parseDate(dateTo);
  const filtered = filterHistory(entries ?? [], {
    query,
    decision: decision === 'ALL' ? null : decision,
    currency: currency === 'ALL' ? null : currency,
    from,
    to,
  });

  const activeFilters = [
    decision !== 'ALL' && { label: decisionLabels[decision], remove: () => setDecision('ALL') },
    currency !== 'ALL' && { label: currency, remove: () => setCurrency('ALL') },
    from && { label: t('history.from', { date: dateFrom }), remove: () => setDateFrom('') },
    to && { label: t('history.until', { date: dateTo }), remove: () => setDateTo('') },
  ].filter((filter) => !!filter);

  const change = async (action: Promise<void>) => {
    setDeleting(null);
    setClearing(false);
    await action.catch(() => {}); // the list below shows what is really stored
    setEntries(await loadHistory());
  };

  // Side by side only if a whole date fits in each field, next to 40 of padding.
  const dateStyle = { flexGrow: 1, flexBasis: 40 + 96 * fontScale };

  const header = (
    <View style={styles.header}>
      <View
        style={[
          styles.search,
          { backgroundColor: theme.background, borderColor: theme.control },
        ]}>
        <AppIcon name="search" color={theme.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('history.searchPlaceholder')}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={t('history.searchPlaceholder')}
          returnKeyType="search"
          style={[styles.searchInput, { color: theme.text }]}
        />
        {query ? (
          <IconButton
            name="close"
            label={t('history.clearSearch')}
            color={theme.textSecondary}
            onPress={() => setQuery('')}
          />
        ) : null}
      </View>

      <Collapsible title={t('history.filters')}>
        <OptionChips<Choice<Decision>>
          label={t('history.decision')}
          value={decision}
          onChange={setDecision}
          options={[
            { value: 'ALL', label: t('history.all') },
            { value: 'CASH', label: decisionLabels.CASH },
            { value: 'INSTALLMENTS', label: decisionLabels.INSTALLMENTS },
          ]}
        />
        {currencies.length > 1 ? (
          <OptionChips<Choice<CurrencyCode>>
            label={t('history.currency')}
            value={currency}
            onChange={setCurrency}
            options={[
              { value: 'ALL', label: t('history.all') },
              ...currencies.map((code) => ({ value: code, label: code })),
            ]}
          />
        ) : null}
        <View style={styles.dates}>
          <View style={dateStyle}>
            <DateField label={t('history.dateFrom')} value={dateFrom} onChangeText={setDateFrom} />
          </View>
          <View style={dateStyle}>
            <DateField label={t('history.dateTo')} value={dateTo} onChangeText={setDateTo} />
          </View>
        </View>
      </Collapsible>

      {activeFilters.length > 0 ? (
        <View style={styles.activeFilters}>
          {activeFilters.map(({ label, remove }) => (
            <Pressable
              key={label}
              onPress={remove}
              accessibilityRole="button"
              accessibilityLabel={t('history.removeFilter', { filter: label })}
              style={({ pressed }) => [
                styles.activeFilter,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" themeColor="onPrimary">
                {label}
              </ThemedText>
              <AppIcon name="close" size={18} color={theme.onPrimary} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        ref={list}
        {...scrollProps}
        data={filtered}
        keyExtractor={(entry) => entry.id}
        contentContainerStyle={[
          screenStyles.content,
          { paddingBottom: Spacing.four + keyboardHeight },
        ]}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <HistoryItem
            entry={item}
            showCountry={currencies.length > 1}
            onOpen={() => router.push({ pathname: '/results', params: { id: item.id } })}
            onEdit={() => {
              load(item, item.id);
              router.navigate('/');
            }}
            onDelete={() => setDeleting(item)}
          />
        )}
        ListEmptyComponent={
          entries ? (
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {t(entries.length === 0 ? 'history.empty' : 'history.emptyFiltered')}
            </ThemedText>
          ) : null
        }
        ListFooterComponent={
          entries && entries.length > 0 ? (
            <Button
              title={t('history.clearAll')}
              variant="ghost"
              icon="trash"
              onPress={() => setClearing(true)}
            />
          ) : null
        }
      />

      <ConfirmDialog
        visible={deleting !== null}
        title={t('history.deleteTitle')}
        message={t('history.deleteMessage', { name: deleting?.name })}
        confirmLabel={t('common.delete')}
        onConfirm={() => deleting && change(deleteCalculation(deleting.id))}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        visible={clearing}
        title={t('history.clearAllTitle')}
        message={t('history.clearAllMessage')}
        confirmLabel={t('history.clearAll')}
        onConfirm={() => change(clearHistory())}
        onCancel={() => setClearing(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.three },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: Spacing.three,
    minHeight: 52,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: Spacing.two },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  activeFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  activeFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: Spacing.three,
  },
  pressed: { opacity: 0.8 },
  empty: { textAlign: 'center', marginVertical: Spacing.five },
});
