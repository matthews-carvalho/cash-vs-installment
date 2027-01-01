import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Row } from '@/utils/report';
import { ThemedText } from './themed-text';

/** Fits the longest word. */
const MIN_LABEL_WIDTH = 110;

/** Labels on the left, values on the right, or below the label when large text leaves no room. */
export function DetailRows({ rows }: { rows: Row[] }) {
  const { fontScale } = useWindowDimensions();

  return (
    <View style={styles.rows}>
      {rows.map(({ label, value }) => (
        <View key={label} style={styles.row}>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={[styles.label, { flexBasis: MIN_LABEL_WIDTH * fontScale }]}>
            {label}
          </ThemedText>
          <ThemedText type="smallBold" style={styles.value}>
            {value}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: Spacing.two },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    // The default, "stretch", makes Android measure the value again with its exact width. Rounding
    // can then take one pixel away, which leaves an empty second line below it.
    alignItems: 'flex-start',
  },
  label: { flexGrow: 1, flexShrink: 1 },
  value: { flexShrink: 1, marginLeft: 'auto', textAlign: 'right' },
});
