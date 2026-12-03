const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/**
 * Layer rules (see docs/architecture.md). Imports that cross a layer the wrong way are errors:
 *   domain  -> may not use React, React Native, Expo, or any UI, data, audio or screen code
 *   content -> may not use UI, features or screens
 *   i18n    -> may not use UI, features, data or screens
 *   ui      -> may not use features, data or screens
 *   data    -> may not use ui, features or screens; src/data/content and the user-data code may not use each other
 *   audio   -> may not use data, domain, content, features, screens, ui, React or React Native (it is pure rules over an engine)
 *   expo-audio -> imported by exactly one file, src/audio/expoEngine.ts (and the developer-only code in src/dev)
 */
const restrict = (patterns) => ({
  // `expo-audio` is in every list: only the engine adapter (and src/dev) may import the sound library.
  'no-restricted-imports': ['error', { patterns: [...patterns, 'expo-audio'] }],
});

const reactPatterns = ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*', 'zustand'];
const screens = ['**/app/**'];
const features = ['**/features/**'];
const data = ['**/data/**', 'expo-sqlite'];
const ui = ['**/ui/**'];
const audio = ['**/audio/**'];

const domainLayer = ['**/domain/**'];
const contentLayer = ['**/content/**'];

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'node_modules/*', 'coverage/*'] },
  // Everything in src/ may not import the sound library, except its adapter and the developer-only spikes.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/audio/expoEngine.ts', 'src/dev/**'],
    rules: restrict([]),
  },
  {
    files: ['src/audio/**/*.{ts,tsx}'],
    ignores: ['src/audio/expoEngine.ts', 'src/audio/generated/**'],
    rules: restrict([
      ...screens,
      ...features,
      ...data,
      ...ui,
      ...domainLayer,
      ...contentLayer,
      ...reactPatterns,
      'expo-router',
    ]),
  },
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
