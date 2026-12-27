import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Row } from '@/utils/report';
import { ThemedText } from './themed-text';

/** Labels on the left, values on the right. */
export function DetailRows({ rows }: { rows: Row[] }) {
  return (
    <View style={styles.rows}>
      {rows.map(({ label, value }) => (
        <View key={label} style={styles.row}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  label: { flex: 1 },
  value: { flexShrink: 1, textAlign: 'right' },
});
