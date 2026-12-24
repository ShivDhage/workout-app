const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const local = require('./eslint/local-rules');

// Packages that work on one platform only, or touch hardware. Reached through src/platform.
const DEVICE = [
  '@kingstinct/*',
  'react-native-ble-plx',
  'react-native-nitro-modules',
  'react-native-share',
  'react-native-view-shot',
  'react-native-webview',
  'expo-ai',
  'expo-app-intents',
  'expo-audio',
  'expo-document-picker',
  'expo-file-system',
  'expo-glass-effect',
  'expo-haptics',
  'expo-image-manipulator',
  'expo-keep-awake',
  'expo-local-authentication',
  'expo-location',
  'expo-media-library',
  'expo-notifications',
  'expo-quick-actions',
  'expo-sharing',
  'expo-speech-recognition',
  'expo-symbols',
  'expo-task-manager',
  '@expo/ui',
  '@expo/ui/*',
];
const SQL = { group: ['expo-sqlite'], message: 'SQL and the database live in src/db.' };
const BLUR = {
  selector: 'JSXAttribute[name.name=/^(onBlur|onEndEditing)$/]',
  message: 'Tapping a button does not blur a field on iPhone. Keep drafts in the shared field in src/ui.',
};

const DYNAMIC = { selector: 'ImportExpression', message: 'Import device packages through src/platform.' };

const only = (files, patterns, ignores = []) => ({
  files,
  ignores,
  rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns }] },
});

module.exports = defineConfig([
  expo,
  { ignores: ['.expo/*', 'dist/*', '.screens/*', 'ios/*', 'android/*', 'coverage/*'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  { files: ['*.config.js', 'plugins/*.js', 'eslint/*.js'], languageOptions: { globals: { __dirname: 'readonly' } } },
  { rules: { 'react-hooks/exhaustive-deps': 'error' } },
  // Jest hoists mocks and node:sqlite is not in the type list, so tests may call require().
  { files: ['__tests__/**'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
    plugins: { local },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      '@typescript-eslint/no-floating-promises': 'error',
      // Only `if (promise)` and spreads. Callbacks such as `undo: () => write(...)` are fine once write() reports failures.
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/return-await': ['error', 'in-try-catch'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      'local/no-clock-in-render': 'error',
      'local/button-needs-name': 'error',
      'no-restricted-syntax': ['error', BLUR, DYNAMIC],
    },
  },
  {
    files: ['src/ui/**', 'src/components/number-value.tsx'],
    rules: { 'no-restricted-syntax': ['error', DYNAMIC] },
  },
  { files: ['src/platform/**'], rules: { 'no-restricted-syntax': ['error', BLUR] } },

  // Layers: domain knows nothing, db knows domain, state knows both, screens go through state.
  only(
    ['src/domain/**'],
    [
      {
        regex: '^(?!\\./|@/domain/|@/data/)',
        message: 'src/domain is pure: no React, device, database or npm imports.',
      },
    ],
  ),
  only(['src/db/**'], [{ regex: '^(?!\\./|@/domain/)', message: 'src/db may import only src/domain.' }]),
  only(
    ['src/ui/**'],
    [
      SQL,
      { regex: '^@/(app|components|state|db)/', message: 'src/ui is generic: no app data.' },
      { group: DEVICE, message: 'Go through src/platform.' },
    ],
  ),
  only(
    ['src/state/**', 'src/components/**', 'src/app/**'],
    [SQL, { group: DEVICE, message: 'Go through src/platform. Expo Go and Android do not have all of these.' }],
    ['src/app/_layout.tsx', 'src/state/store.tsx'],
  ),
  only(
    ['src/platform/**'],
    [SQL, { regex: '^@/(app|components|state|db)/', message: 'src/platform sits below state.' }],
  ),
  {
    files: ['src/domain/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: ":not(AssignmentPattern) > NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Pass the time in.',
        },
        {
          selector: ":not(AssignmentPattern) > CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'Pass the time in.',
        },
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: 'Pass it in.',
        },
      ],
    },
  },
]);
