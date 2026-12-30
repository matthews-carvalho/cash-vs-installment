import { useRef, type PropsWithChildren } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboardSpace } from '@/hooks/use-keyboard-space';

interface ScreenProps extends PropsWithChildren {
  /** Without a tab bar, the content itself keeps clear of the system's navigation bar. */
  hasTabBar?: boolean;
}

/** The common scrolling layout: centered content that keeps clear of the keyboard. */
export function Screen({ hasTabBar = true, children }: ScreenProps) {
  const { bottom } = useSafeAreaInsets();
  const scrollView = useRef<ScrollView>(null);
  const { keyboardHeight, scrollProps } = useKeyboardSpace((y) =>
    scrollView.current?.scrollTo({ y }),
  );
  const paddingBottom = Spacing.four + (hasTabBar ? 0 : bottom) + keyboardHeight;

  return (
    <ScrollView
      ref={scrollView}
      {...scrollProps}
      contentContainerStyle={[screenStyles.content, { paddingBottom }]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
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
