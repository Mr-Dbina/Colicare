// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const firebaseJsSdk = {
  paths: [
    {
      name: 'firebase',
      message: 'Use src/lib/firebase.ts (React Native Firebase), not the Firebase JS SDK.',
    },
  ],
  patterns: [
    {
      group: ['firebase/*'],
      message: 'Use src/lib/firebase.ts (React Native Firebase), not the Firebase JS SDK.',
    },
  ],
};

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/firebase.ts', 'src/lib/__tests__/firebase.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          ...firebaseJsSdk,
          patterns: [
            ...firebaseJsSdk.patterns,
            {
              group: ['@react-native-firebase/*'],
              message: 'Import auth and db from src/lib/firebase.ts only.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/lib/__tests__/firebase.test.ts'],
    rules: {
      'no-restricted-imports': ['error', firebaseJsSdk],
    },
  },
]);
