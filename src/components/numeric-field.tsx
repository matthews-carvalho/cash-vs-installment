import { StyleSheet, TextInput, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

interface NumericFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** Leading symbol shown inside the field, e.g. a currency symbol. */
  prefix?: string;
  /** Trailing symbol, e.g. "%". */
  suffix?: string;
  error?: string;
  hint?: string;
  /** "decimal-pad" for money/rates, "number-pad" for whole months. */
  keyboardType?: 'decimal-pad' | 'number-pad';
}

export function NumericField({
  label,
  value,
  onChangeText,
  placeholder,
  prefix,
  suffix,
  error,
  hint,
  keyboardType = 'decimal-pad',
}: NumericFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.wrapper}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View
        style={[
          styles.field,
          { backgroundColor: theme.background, borderColor: error ? theme.danger : theme.border },
        ]}>
        {prefix ? (
          <ThemedText type="default" themeColor="textSecondary">
            {prefix}
          </ThemedText>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          keyboardType={keyboardType}
          inputMode={keyboardType === 'number-pad' ? 'numeric' : 'decimal'}
          style={[styles.input, { color: theme.text }]}
          accessibilityLabel={label}
        />
        {suffix ? (
          <ThemedText type="default" themeColor="textSecondary">
            {suffix}
          </ThemedText>
        ) : null}
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.one },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.two,
  },
});
