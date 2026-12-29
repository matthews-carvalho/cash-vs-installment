import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Spacing } from '@/constants/theme';
import { isComparison } from '@/core/evaluate';
import type { SavedCalculation } from '@/core/types';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency, formatDateTime } from '@/utils/format';
import { offerName } from '@/utils/report';
import { AppIcon } from './app-icon';
import { IconButton } from './icon-button';
import { ThemedText } from './themed-text';

interface HistoryItemProps {
  entry: SavedCalculation;
  /** Says the country and the currency, where the history has more than one. */
  showCountry: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** A saved calculation. Swiping it to the left asks to delete it, like the button does. */
export function HistoryItem({ entry, showCountry, onOpen, onEdit, onDelete }: HistoryItemProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const swipeable = useRef<SwipeableMethods>(null);
  const isInstallments = entry.decision === 'INSTALLMENTS';
  const { name, currency } = entry;

  return (
    <Swipeable
      ref={swipeable}
      friction={1.5}
      rightThreshold={64}
      renderRightActions={() => (
        <View style={[styles.swipe, { backgroundColor: theme.danger }]}>
          <AppIcon name="trash" size={24} color={theme.onDanger} />
        </View>
      )}
      onSwipeableOpen={() => {
        swipeable.current?.close();
        onDelete();
      }}>
      <View
        style={[
          styles.item,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
          <ThemedText type="smallBold" numberOfLines={2}>
            {name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatDateTime(entry.savedAt)}
            {showCountry ? ` · ${t(`countries.${entry.country}`)} (${currency})` : null}
          </ThemedText>
          {isComparison(entry) ? (
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
              {entry.offers.map((_, index) => offerName(entry, index)).join(' × ')}
            </ThemedText>
          ) : null}
          <View
            style={[styles.pill, { backgroundColor: isInstallments ? theme.success : theme.danger }]}>
            <ThemedText type="smallBold" themeColor={isInstallments ? 'onSuccess' : 'onDanger'}>
              {t(isInstallments ? 'results.payInstallments' : 'results.payCash')}
            </ThemedText>
          </View>
          <ThemedText type="small">{resultText(entry, t)}</ThemedText>
        </Pressable>
        <View style={styles.actions}>
          <IconButton name="edit" label={t('history.editEntry', { name })} onPress={onEdit} />
          <IconButton
            name="trash"
            label={t('history.deleteEntry', { name })}
            onPress={onDelete}
            color={theme.danger}
          />
        </View>
      </View>
    </Swipeable>
  );
}

function resultText(entry: SavedCalculation, t: ReturnType<typeof useTranslation>['t']): string {
  const { currency, netAdvantage, bestOffer, savings } = entry;
  if (netAdvantage !== null) {
    return t('history.netAdvantage', { amount: formatCurrency(netAdvantage, currency) });
  }
  if (bestOffer === null) return t('history.tie');
  const store = offerName(entry, bestOffer);
  const amount = formatCurrency(savings ?? 0, currency);
  return `${t('comparison.bestOffer', { store })} · ${t('history.savings', { amount })}`;
}

const styles = StyleSheet.create({
  swipe: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 96,
    marginLeft: Spacing.two,
    borderRadius: 16,
  },
  item: { flexDirection: 'row', borderRadius: 16, borderWidth: 1 },
  main: { flex: 1, gap: Spacing.one, padding: Spacing.three },
  pressed: { opacity: 0.7 },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 14,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  actions: { justifyContent: 'center' },
});
