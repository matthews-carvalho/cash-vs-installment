// Jest has no native modules. These libraries come with a replacement for tests.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));

// The tests run offline, unless they use mockCentralBank from jest/central-bank.js.
global.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed')));

jest.mock('expo-crypto', () => ({ getRandomValues: require('crypto').randomFillSync }));
