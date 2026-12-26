/* eslint-env jest */
// The native halves of these libraries do not exist in Jest.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
require('react-native-gesture-handler/jestSetup');
// React Native's Jest preset pretends the text size is 200%.
require('./src/lib/testing/textScale').setTextScale(1);
