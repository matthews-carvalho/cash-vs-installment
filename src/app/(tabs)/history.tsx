import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { OptionChips } from '@/components/option-chips';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { CurrencyCode, Decision, SavedCalculation } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { clearHistory, deleteCalculation, loadHistory } from '@/storage/repository';
import { CURRENCY_CODES } from '@/utils/currencies';
import { formatCurrency, formatDateTime } from '@/utils/format';

type DecisionFilter = 'ALL' | Decision;
type CurrencyFilter = 'ALL' | CurrencyCode;

export default function HistoryScreen() {
  const { t } = useTranslation();
  const theme = useTheme();

  const [entries, setEntries] = useState<SavedCalculation[]>([]);
  const [query, setQuery] = useState('');
  const [decision, setDecision] = useState<DecisionFilter>('ALL');
  const [currency, setCurrency] = useState<CurrencyFilter>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SavedCalculation | null>(null);
  const [clearVisible, setClearVisible] = useState(false);

  const refresh = useCallback(() => {
    loadHistory().then(setEntries);
  }, []);

  // Reload whenever the tab regains focus so new saves/deletes show up.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (q && !e.name.toLowerCase().includes(q)) return false;
      if (decision !== 'ALL' && e.decision !== decision) return false;
      if (currency !== 'ALL' && e.currency !== currency) return false;
      const day = e.savedAt.slice(0, 10); // YYYY-MM-DD
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    });
  }, [entries, query, decision, currency, dateFrom, dateTo]);

  const openDetail = (e: SavedCalculation) => {
    router.push({
      pathname: '/results',
      params: {
        cash: String(e.cashPrice),
        total: String(e.totalInstallment),
        months: String(e.numberOfMonths),
        rate: String(e.yearlyInterestRate),
        currency: e.currency,
        name: e.name,
        readOnly: '1',
      },
    });
  };

  const editEntry = (e: SavedCalculation) => {
    router.push({
      pathname: '/',
      params: {
        cash: String(e.cashPrice),
        total: String(e.totalInstallment),
        months: String(e.numberOfMonths),
        rate: String(e.yearlyInterestRate),
        currency: e.currency,
        prefill: String(Date.now()),
      },
    });
  };

  const confirmDelete = async () => {
    if (deleteTarget) await deleteCalculation(deleteTarget.id);
    setDeleteTarget(null);
    refresh();
  };

  const confirmClear = async () => {
    await clearHistory();
    setClearVisible(false);
    refresh();
  };

  const filtersActive = decision !== 'ALL' || currency !== 'ALL' || dateFrom !== '' || dateTo !== '';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.headerArea}>
            <View
              style={[
                styles.search,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}>
              <AppIcon name="search" size={18} color={theme.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('history.searchPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: theme.text }]}
              />
            </View>

            <Pressable
              onPress={() => setFiltersOpen((v) => !v)}
              style={styles.filterToggle}
              accessibilityRole="button">
              <AppIcon name="filter" size={18} color={filtersActive ? theme.primary : theme.text} />
              <ThemedText
                type="smallBold"
                style={{ color: filtersActive ? theme.primary : theme.text }}>
                {t('history.filters')}
              </ThemedText>
            </Pressable>

            {filtersOpen ? (
              <View style={styles.filters}>
                <OptionChips<DecisionFilter>
                  label={t('history.decision')}
                  scroll={false}
                  value={decision}
                  onChange={setDecision}
                  options={[
                    { value: 'ALL', label: t('history.allDecisions') },
                    { value: 'CASH', label: t('results.payCash') },
                    { value: 'INSTALLMENTS', label: t('results.payInstallments') },
                  ]}
                />
                <OptionChips<CurrencyFilter>
                  label={t('history.currency')}
                  scroll={false}
                  value={currency}
                  onChange={setCurrency}
                  options={[
                    { value: 'ALL', label: t('history.all') },
                    ...CURRENCY_CODES.map((c) => ({ value: c, label: c })),
                  ]}
                />
                <View style={styles.dateRow}>
                  <View style={styles.dateField}>
                    <ThemedText type="smallBold" themeColor="textSecondary">
                      {t('history.dateFrom')}
                    </ThemedText>
                    <TextInput
                      value={dateFrom}
                      onChangeText={setDateFrom}
                      placeholder="2026-01-01"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="none"
                      style={[styles.dateInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
                    />
                  </View>
                  <View style={styles.dateField}>
                    <ThemedText type="smallBold" themeColor="textSecondary">
                      {t('history.dateTo')}
                    </ThemedText>
                    <TextInput
                      value={dateTo}
                      onChangeText={setDateTo}
                      placeholder="2026-12-31"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="none"
                      style={[styles.dateInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {entries.length > 0 ? (
              <Button
                title={t('history.clearAll')}
                variant="ghost"
                icon="trash"
                onPress={() => setClearVisible(true)}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <HistoryItem
            entry={item}
            onPress={() => openDetail(item)}
            onEdit={() => editEntry(item)}
            onDelete={() => setDeleteTarget(item)}
          />
        )}
        ListEmptyComponent={
          <ThemedText type="default" themeColor="textSecondary" style={styles.empty}>
            {entries.length === 0 ? t('history.empty') : t('history.emptyFiltered')}
          </ThemedText>
        }
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title={t('history.deleteTitle')}
        message={t('history.deleteMessage')}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        visible={clearVisible}
        title={t('history.clearAllTitle')}
        message={t('history.clearAllMessage')}
        confirmLabel={t('history.clearAll')}
        destructive
        onConfirm={confirmClear}
        onCancel={() => setClearVisible(false)}
      />
    </View>
  );
}

function HistoryItem({
  entry,
  onPress,
  onEdit,
  onDelete,
}: {
  entry: SavedCalculation;
  onPress: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const isInstallments = entry.decision === 'INSTALLMENTS';
  const accent = isInstallments ? theme.success : theme.danger;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.item,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && { opacity: 0.85 },
      ]}>
      <View style={styles.itemMain}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {entry.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatDateTime(entry.savedAt)}
        </ThemedText>
        <View style={styles.itemMeta}>
          <View style={[styles.pill, { backgroundColor: accent }]}>
            <ThemedText type="small" style={styles.pillText}>
              {isInstallments ? t('results.payInstallments') : t('results.payCash')}
            </ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {formatCurrency(entry.netAdvantage, entry.currency)}
          </ThemedText>
        </View>
      </View>
      <View style={styles.itemActions}>
        <Pressable onPress={onEdit} hitSlop={8} accessibilityLabel={t('common.edit')}>
          <AppIcon name="calculator" size={20} color={theme.textSecondary} />
        </Pressable>
        <Pressable onPress={onDelete} hitSlop={8} accessibilityLabel={t('common.delete')}>
          <AppIcon name="trash" size={20} color={theme.danger} />
        </Pressable>
      </View>
    </Pressable>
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
  headerArea: { gap: Spacing.three },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    minHeight: 48,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  filters: { gap: Spacing.three },
  dateRow: { flexDirection: 'row', gap: Spacing.three },
  dateField: { flex: 1, gap: Spacing.one },
  dateInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 14,
  },
  empty: { textAlign: 'center', marginTop: Spacing.six },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
  },
  itemMain: { flex: 1, gap: Spacing.half },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
  },
  pillText: { color: '#ffffff' },
  itemActions: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'center',
  },
});
