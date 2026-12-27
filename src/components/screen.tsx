import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';

interface ScreenProps extends PropsWithChildren {
  /** Without a tab bar, the content itself keeps clear of the system's navigation bar. */
  hasTabBar?: boolean;
}

/** The common scrolling layout: centered content that keeps clear of the keyboard. */
export function Screen({ hasTabBar = true, children }: ScreenProps) {
  const { bottom } = useSafeAreaInsets();
  const paddingBottom = Spacing.four + (hasTabBar ? 0 : bottom);

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <ScrollView
        contentContainerStyle={[screenStyles.content, { paddingBottom }]}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const screenStyles = StyleSheet.create({
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});

const styles = StyleSheet.create({ container: { flex: 1 } });
