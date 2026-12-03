const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/**
 * Layer rules (see docs/architecture.md). Imports that cross a layer the wrong way are errors:
 *   domain  -> may not use React, React Native, Expo, or any UI, data, audio or screen code
 *   content -> may not use UI, features or screens
 *   i18n    -> may not use UI, features, data or screens
 *   ui      -> may not use features, data or screens
 *   data    -> may not use ui, features or screens; src/data/content and the user-data code may not use each other
 */
const restrict = (patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

const reactPatterns = ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*', 'zustand'];
const screens = ['**/app/**'];
const features = ['**/features/**'];
const data = ['**/data/**', 'expo-sqlite'];
const ui = ['**/ui/**'];
const audio = ['**/audio/**'];

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'node_modules/*', 'coverage/*'] },
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: restrict([...reactPatterns, ...screens, ...features, ...data, ...ui, ...audio]),
  },
  {
    files: ['src/content/**/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...ui]),
  },
  {
    files: ['src/i18n/**/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...data, ...ui]),
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...data]),
  },
  {
    files: ['src/data/**/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...ui]),
  },
  // Content (read-only, replaced as a whole) and user data (profiles, progress) never mix: the
  // content side may not import anything from the user side, and the user side not from content.
  {
    files: ['src/data/content/**/*.{ts,tsx}'],
    rules: restrict([
      ...screens,
      ...features,
      ...ui,
      '../repositories',
      '../repositories/**',
      '../migrations',
      '../migrations/**',
      '../migrate',
      '../store',
      '../openUserDatabase',
    ]),
  },
  {
    files: ['src/data/repositories/**/*.{ts,tsx}', 'src/data/migrations/**/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...ui, '../content', '../content/**']),
  },
  {
    files: ['src/data/*.{ts,tsx}'],
    rules: restrict([...screens, ...features, ...ui, './content', './content/**']),
  },
  {
    files: ['__tests__/**/*.{ts,tsx}', 'jest.setup.ts'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
      },
    },
  },
]);
