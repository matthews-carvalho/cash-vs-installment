import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, TextInput, type KeyboardEvent } from 'react-native';

import { useKeyboardSpace } from './use-keyboard-space';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

const KEYBOARD_TOP = 500;

let fieldTop: number;
let keyboard: Record<string, (event?: KeyboardEvent) => void>;

const openKeyboard = () =>
  act(async () =>
    keyboard.keyboardDidShow({
      endCoordinates: { screenX: 0, screenY: KEYBOARD_TOP, width: 360, height: 300 },
    } as KeyboardEvent),
  );

beforeEach(() => {
  keyboard = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    keyboard[name] = listener as (typeof keyboard)[string];
    return { remove: jest.fn() } as never;
  });
  jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({
    measureInWindow: (done: (...box: number[]) => void) => done(0, fieldTop, 300, 50),
  } as never);
});

afterEach(() => jest.restoreAllMocks());

it('scrolls up a field that the opening keyboard covers, and only such a field', async () => {
  const scrollTo = jest.fn();
  await renderHook(() => useKeyboardSpace(scrollTo));

  fieldTop = 100;
  await openKeyboard();
  expect(scrollTo).not.toHaveBeenCalled();

  fieldTop = 600;
  await openKeyboard();
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo.mock.calls[0][0]).toBeGreaterThanOrEqual(600 + 50 - KEYBOARD_TOP);
});

it('scrolls up a field that gets the focus while the keyboard is already open', async () => {
  const scrollTo = jest.fn();
  const { result } = await renderHook(() => useKeyboardSpace(scrollTo));
  const focus = () => act(async () => result.current.scrollProps.onFocus());

  fieldTop = 480;
  await focus();
  expect(scrollTo).not.toHaveBeenCalled(); // the keyboard is still closed

  fieldTop = 100;
  await openKeyboard();
  fieldTop = 480;
  await focus();
  expect(scrollTo).toHaveBeenCalledTimes(1);

  await act(async () => keyboard.keyboardDidHide());
  await focus();
  expect(scrollTo).toHaveBeenCalledTimes(1);
});
