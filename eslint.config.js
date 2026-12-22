import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  {
    ignores: ['node_modules/', 'dist/', 'data/', 'conversations/', 'coverage/', '.claude/'],
  },
  js.configs.recommended,
  {
    files: ['server/**/*.js', 'tests/server/**/*.js', '*.config.js', 'client/vite.config.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
  {
    files: ['client/src/**/*.{js,jsx}', 'tests/client/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Core ESLint cannot see JSX usage of imported components without eslint-plugin-react;
      // treat capitalised identifiers as used to avoid false positives.
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z]' }],
    },
  },
];
