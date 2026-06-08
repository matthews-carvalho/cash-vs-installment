import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Button } from './button';
import { ThemedText } from './themed-text';

interface PromptDialogProps {
  visible: boolean;
  title: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

/** A single-line text-entry dialog (used to name a calculation before saving). */
export function PromptDialog({
  visible,
  title,
  placeholder,
  initialValue = '',
  confirmLabel,
  onSubmit,
  onCancel,
}: PromptDialogProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [value, setValue] = useState(initialValue);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
      setTouched(false);
    }
  }, [visible, initialValue]);

  const trimmed = value.trim();
  const showError = touched && trimmed.length === 0;

  const submit = () => {
    setTouched(true);
    if (trimmed.length === 0) return;
    onSubmit(trimmed);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[styles.dialog, { backgroundColor: theme.background, borderColor: theme.border }]}
          onPress={(e) => e.stopPropagation()}>
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={theme.textSecondary}
            autoFocus
            onSubmitEditing={submit}
            style={[
              styles.input,
              {
                color: theme.text,
                backgroundColor: theme.backgroundElement,
                borderColor: showError ? theme.danger : theme.border,
              },
            ]}
          />
          {showError ? (
            <ThemedText type="small" themeColor="danger">
              {t('results.saveNameRequired')}
            </ThemedText>
          ) : null}
          <View style={styles.actions}>
            <Button title={confirmLabel ?? t('common.save')} onPress={submit} />
            <Button title={t('common.cancel')} variant="ghost" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  dialog: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  title: { fontSize: 22, lineHeight: 28 },
  input: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  actions: { gap: Spacing.two, marginTop: Spacing.two },
});
