import { Pressable, StyleSheet, type ColorValue } from 'react-native';

import { AppIcon, type IconName } from './app-icon';

interface IconButtonProps {
  name: IconName;
  /** What screen readers say. */
  label: string;
  onPress: () => void;
  color?: ColorValue;
}

/** A button with only an icon, large enough to tap. */
export function IconButton({ name, label, onPress, color }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <AppIcon name={name} size={22} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.7 },
});
