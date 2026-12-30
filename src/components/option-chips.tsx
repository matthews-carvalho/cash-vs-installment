import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface OptionChipsProps<T extends string | number> {
  label: string;
  options: ChipOption<T>[];
  /** `null` if nothing is selected yet. */
  value: T | null;
  onChange: (value: T) => void;
  hint?: string;
  error?: string;
}

/** A single choice shown as chips. They wrap, so every option is visible on narrow screens. */
export function OptionChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hint,
  error,
}: OptionChipsProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              role="radio"
              aria-checked={checked}
              accessibilityLabel={option.label}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: checked ? theme.primary : theme.background,
                  borderColor: checked ? theme.primary : error ? theme.danger : theme.control,
                },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" themeColor={checked ? 'onPrimary' : 'text'}>
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {error || hint ? (
        <ThemedText
          type="small"
          themeColor={error ? 'danger' : 'textSecondary'}
          accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {error ?? hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 22,
    borderWidth: 1,
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
