import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

interface DialogProps extends PropsWithChildren {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Called when the window is open. */
  onShow?: () => void;
}

/** A centered window that moves out of the keyboard's way. Tapping outside closes it. */
export function Dialog({ visible, title, onClose, onShow, children }: DialogProps) {
  const theme = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
      onShow={onShow}>
      <KeyboardAvoidingView behavior="padding" style={styles.container}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
          accessible={false}
          tabIndex={-1}
        />
        <View
          style={[styles.dialog, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <ThemedText type="heading" accessibilityRole="header">
            {title}
          </ThemedText>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: Spacing.four },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  dialog: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
});
