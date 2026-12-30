import type { Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  ref?: Ref<TextInput>;
  label: string;
  /** Leading symbol shown inside the field, e.g. a currency symbol. */
  prefix?: string;
  /** Trailing symbol, e.g. "%". */
  suffix?: string;
  error?: string;
  hint?: string;
}

/** A labeled field with room for a hint, which an error replaces. */
export function TextField({ label, prefix, suffix, error, hint, ...input }: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.wrapper}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <View
        style={[
          styles.field,
          { backgroundColor: theme.background, borderColor: error ? theme.danger : theme.control },
        ]}>
        {prefix ? <ThemedText themeColor="textSecondary">{prefix}</ThemedText> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={error !== undefined}
          placeholderTextColor={theme.textSecondary}
          {...input}
          style={[styles.input, { color: theme.text }]}
        />
        {suffix ? <ThemedText themeColor="textSecondary">{suffix}</ThemedText> : null}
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
    // Lets the field shrink on narrow browsers, where an input has a default width.
    minWidth: 0,
    fontSize: 16,
    paddingVertical: Spacing.two,
  },
});
