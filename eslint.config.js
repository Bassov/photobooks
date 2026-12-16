import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import playwright from 'eslint-plugin-playwright'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import vitest from '@vitest/eslint-plugin'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import {
  COMPLEXITY_LIMIT,
  PRODUCT_FILES,
  PRODUCT_IGNORES,
  complexityBaselinePlugin,
} from './scripts/check-complexity.mjs'
import { COMPLEXITY_BASELINE } from './scripts/complexity-baseline.mjs'

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'test-results',
      'playwright-report',
      'blob-report',
      'reports',
      '.lighthouseci',
      'lighthouserc.cjs',
      '.stryker-tmp',
      'uikit/**',
      // The old kit's source, frozen for the old-kit e2e specs (Q-40).
      'e2e/fixtures/kit-archive-src/**',
    ],
  },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['e2e/**/*.{ts,tsx}', '**/*.{test,spec}.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
    },
  },
  {
    files: [
      'src/**/*.{test,spec}.{ts,tsx}',
      'scripts/**/*.test.mjs',
      'scripts/**/*.test.ts',
    ],
    plugins: { vitest },
    rules: {
      'vitest/no-focused-tests': 'error',
      'vitest/no-disabled-tests': 'error',
      'vitest/no-conditional-in-test': 'error',
    },
  },
  {
    files: ['e2e/**/*.{ts,tsx}'],
    plugins: { playwright },
    rules: {
      'playwright/no-focused-test': 'error',
      'playwright/no-skipped-test': 'error',
      'playwright/no-conditional-in-test': 'error',
      'playwright/no-wait-for-timeout': 'error',
    },
  },
  {
    // lint runs with --max-warnings=0, so the warning is opt-in: it fires only in a kit-next spec that imports
    // restingBoxes (a moved spec cannot slip back); a spec on another branch never turns red when this merges.
    files: ['e2e/kit-next-*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector:
            "Program:has(ImportDeclaration[source.value=/restingBoxes/]) CallExpression[callee.property.name='boundingBox']",
          message:
            'Read geometry at rest: resting / restingBoxes from e2e/fixtures/restingBoxes.ts (animationsSettled, one evaluate).',
        },
      ],
    },
  },
  {
    // Review finding 13: a whole LibraryMeta written from memory drops what
    // another tab wrote meanwhile; product code passes a change of the file
    // as read under the library lock (object form: test seeds only).
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.test-helpers.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name='updateLibrary'][arguments.0.type!='ArrowFunctionExpression']",
          message:
            'Pass updateLibrary a change of library.json as stored ((stored) => …), not a whole LibraryMeta.',
        },
      ],
    },
  },
  {
    // Core `complexity` for product code: new functions stay at or under the
    // limit; the ones already over it (the baseline) may shrink, never grow.
    files: PRODUCT_FILES,
    ignores: PRODUCT_IGNORES,
    plugins: { 'complexity-baseline': complexityBaselinePlugin },
    rules: {
      'complexity-baseline/baseline': [
        'error',
        { max: COMPLEXITY_LIMIT, baseline: COMPLEXITY_BASELINE },
      ],
    },
  },
  {
    // The Cloudflare relay sees users' setup tokens: it logs nothing.
    files: ['src/worker/**/*.ts'],
    rules: { 'no-console': 'error' },
  },
  eslintConfigPrettier,
)
