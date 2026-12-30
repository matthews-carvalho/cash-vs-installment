import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CollapsibleProps extends PropsWithChildren {
  title: string;
  /** What is inside, shown while it is closed. */
  summary?: string;
  /** Controls the section from outside. Without it, the section controls itself. */
  open?: boolean;
  onToggle?: () => void;
}

export function Collapsible({ children, title, summary, open, onToggle }: CollapsibleProps) {
  const theme = useTheme();
  const [ownOpen, setOwnOpen] = useState(false);
  const isOpen = open ?? ownOpen;

  const toggle = () => {
    setOwnOpen(!isOpen);
    onToggle?.();
  };

  return (
    <View style={[styles.section, { borderColor: theme.control }]}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        aria-expanded={isOpen}
        style={({ pressed }) => [styles.heading, pressed && styles.pressed]}>
        <View style={styles.titles}>
          <ThemedText type="smallBold">{title}</ThemedText>
          {summary && !isOpen ? (
            <ThemedText type="small" themeColor="textSecondary">
              {summary}
            </ThemedText>
          ) : null}
        </View>
        <AppIcon name={isOpen ? 'chevronUp' : 'chevronDown'} size={24} />
      </Pressable>
      {isOpen ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Isolated for the same reason as Card.
  section: { borderWidth: 1, borderRadius: 14, isolation: 'isolate' },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  titles: { flex: 1 },
  pressed: { opacity: 0.7 },
  content: { gap: Spacing.three, padding: Spacing.three, paddingTop: Spacing.two },
});
