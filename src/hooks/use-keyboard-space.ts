import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Keyboard, TextInput, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/** Kept visible below the field, for its hint or error. */
const MARGIN = 72;

const HIDDEN = { top: 0, height: 0 };

/**
 * Keeps the field being typed in above the keyboard, which covers part of the screen without
 * resizing it. The scrolling component needs `scrollProps`, and `keyboardHeight` as extra padding
 * at the end of its content.
 */
export function useKeyboardSpace(scrollTo: (offset: number) => void) {
  const isFocused = useIsFocused();
  const [keyboard, setKeyboard] = useState(HIDDEN);
  const offset = useRef(0);

  useEffect(() => {
    if (!isFocused) return;
    const listeners = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
        setKeyboard({ top: endCoordinates.screenY, height: endCoordinates.height }),
      ),
      Keyboard.addListener('keyboardDidHide', () => setKeyboard(HIDDEN)),
    ];
    return () => {
      listeners.forEach((listener) => listener.remove());
      setKeyboard(HIDDEN);
    };
  }, [isFocused]);

  const showFocusedField = () => {
    if (keyboard.height === 0) return;
    TextInput.State.currentlyFocusedInput()?.measureInWindow((_x, y, _width, height) => {
      const covered = y + height + MARGIN - keyboard.top;
      if (covered > 0) scrollTo(offset.current + covered);
    });
  };

  // Runs once the content has the extra padding, because it may need that room to scroll.
  const onKeyboardChange = useEffectEvent(showFocusedField);
  useEffect(() => onKeyboardChange(), [keyboard]);

  return {
    keyboardHeight: keyboard.height,
    scrollProps: {
      // Any field inside: the focus can move to another one while the keyboard stays open.
      onFocus: showFocusedField,
      scrollEventThrottle: 16,
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = nativeEvent.contentOffset.y;
      },
    },
  };
}
