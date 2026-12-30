import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Table } from '@/utils/report';
import { ThemedText } from './themed-text';

const FIRST_ROWS = 24;
const CHARACTER_WIDTH = 8.5;
const MIN_CHARACTERS = 4;

const longestWord = (title: string) => Math.max(...title.split(' ').map((word) => word.length));

/**
 * A table of numbers that scrolls sideways inside its own area, and says so when it does: not every
 * phone draws a scroll bar. Titles wrap, so that more columns fit. Long tables show their first
 * rows at once and add the others right after, so that opening one is instant.
 */
export function DataTable({ header, rows, redRows = [] }: Table) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [areaWidth, setAreaWidth] = useState(Infinity);
  const { fontScale } = useWindowDimensions();
  const visibleRows = useDeferredValue(rows, rows.slice(0, FIRST_ROWS));
  const widths = header.map(
    (title, column) =>
      Math.max(MIN_CHARACTERS, longestWord(title), ...rows.map((row) => row[column].length)) *
        CHARACTER_WIDTH *
        fontScale +
      Spacing.three,
  );
  const tableWidth = widths.reduce((sum, width) => sum + width, 0);

  const line = (cells: string[], isHeader: boolean, isRed = false) =>
    cells.map((text, column) => (
      <ThemedText
        key={column}
        role={isHeader ? 'columnheader' : 'cell'}
        type={isHeader ? 'smallBold' : 'small'}
        themeColor={isHeader ? 'textSecondary' : isRed ? 'danger' : 'text'}
        style={[styles.cell, { width: widths[column] }, column === 0 && styles.firstCell]}>
        {text}
      </ThemedText>
    ));

  return (
    <View onLayout={(event) => setAreaWidth(event.nativeEvent.layout.width)}>
      {tableWidth > areaWidth ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('results.tableScrolls')}
        </ThemedText>
      ) : null}
      <ScrollView horizontal persistentScrollbar>
        <View role="table">
          <View role="row" style={[styles.row, styles.header, { borderColor: theme.control }]}>
            {line(header, true)}
          </View>
          {visibleRows.map((row, index) => {
            const isRed = redRows.includes(index);
            return (
              <View
                key={row[0]}
                role="row"
                style={[
                  styles.row,
                  { borderColor: theme.border },
                  isRed && { backgroundColor: theme.dangerBg },
                ]}>
                {line(row, false, isRed)}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  header: { alignItems: 'flex-end' },
  cell: {
    padding: Spacing.two,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  firstCell: { textAlign: 'left' },
});
