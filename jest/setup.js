// Jest has no native modules. These libraries come with a replacement for tests.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));

jest.mock('expo-crypto', () => ({ getRandomValues: require('crypto').randomFillSync }));
