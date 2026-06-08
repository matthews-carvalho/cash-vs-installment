import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

interface OptionChipsProps<T extends string> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Render in a horizontal scroll row (default) or wrap onto multiple lines. */
  scroll?: boolean;
  label?: string;
}

export function OptionChips<T extends string>({
  options,
  value,
  onChange,
  scroll = true,
  label,
}: OptionChipsProps<T>) {
  const theme = useTheme();

  const chips = options.map((opt) => {
    const selected = opt.value === value;
    return (
      <Pressable
        key={opt.value}
        onPress={() => onChange(opt.value)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={opt.label}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: selected ? theme.primary : theme.backgroundElement,
            borderColor: selected ? theme.primary : theme.border,
          },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="smallBold" style={{ color: selected ? '#ffffff' : theme.text }}>
          {opt.label}
        </ThemedText>
      </Pressable>
    );
  });

  return (
    <View style={styles.group}>
      {label ? (
        <ThemedText type="smallBold" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      {scroll ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {chips}
        </ScrollView>
      ) : (
        <View style={[styles.row, styles.wrap]}>{chips}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.one },
  row: { flexDirection: 'row', gap: Spacing.two },
  wrap: { flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
