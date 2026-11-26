import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/**
 * Besides the usual TS/React rules, two project rules enforce spec §0.3/§0.4/§0.9:
 *  - no hard-coded hex colours outside src/design/tokens.ts
 *  - no Arabic text written directly in JSX (all copy lives in src/i18n/ar.json)
 */
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'scripts', 'screenshots'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/#[0-9a-fA-F]{3,8}\\b/]',
          message: 'Hard-coded colour. Import it from src/design/tokens.ts.',
        },
        {
          selector: 'JSXText[value=/[\\u0600-\\u06FF]/]',
          message: 'Hard-coded Arabic text. Add it to src/i18n/ar.json and use t().',
        },
      ],
    },
  },
  {
    files: ['src/design/tokens.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // test fixtures legitimately contain literal copy to assert against
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*'],
    rules: { 'react-refresh/only-export-components': 'off', 'no-restricted-syntax': 'off' },
  },
);
