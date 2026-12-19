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
  KIT_FILES,
  KIT_IGNORES,
  KIT_SHELF_IGNORE,
  PRODUCT_FILES,
  PRODUCT_IGNORES,
  complexityBaselinePlugin,
} from './scripts/check-complexity.mjs'
import { COMPLEXITY_BASELINE } from './scripts/complexity-baseline.mjs'

/**
 * Product rules with many hits in the kit when it came under lint (count in
 * parentheses): off for uikit/src while it is being rebuilt.
 */
const KIT_RULES_OFF = [
  '@typescript-eslint/no-confusing-void-expression', // 324
  '@typescript-eslint/no-unnecessary-condition', // 258
  'react-refresh/only-export-components', // 127
  '@typescript-eslint/restrict-template-expressions', // 99
  '@typescript-eslint/prefer-nullish-coalescing', // 44
  'react-hooks/refs', // 42
  '@typescript-eslint/restrict-plus-operands', // 40
  '@typescript-eslint/no-deprecated', // 36
  '@typescript-eslint/prefer-optional-chain', // 35
  '@typescript-eslint/no-unused-vars', // 24
  '@typescript-eslint/no-empty-function', // 19
  '@typescript-eslint/no-unnecessary-type-assertion', // 17
  '@typescript-eslint/non-nullable-type-assertion-style', // 16
  '@typescript-eslint/consistent-type-definitions', // 16
  'react-hooks/set-state-in-effect', // 15
  'react-hooks/exhaustive-deps', // 13
]

/**
 * Rules with few kit hits stay on for the kit; only the files that broke them
 * when the kit came under lint are exempt. Drop a file once it is fixed; never
 * add one. uikit/src/shelf/** is rewritten by fv2-kit-shelf-split.
 * @type {Record<string, string[]>}
 */
const KIT_RULE_DEBT = {
  '@typescript-eslint/no-dynamic-delete': [
    'uikit/src/cover/BookSettings/SizeGroup.tsx',
    'uikit/src/design/demo/useFill.ts',
  ],
  '@typescript-eslint/no-meaningless-void-operator': [
    'uikit/src/settings/demo/HostingSection.tsx',
    'uikit/src/settings/demo/SetupWay.tsx',
    KIT_SHELF_IGNORE,
  ],
  '@typescript-eslint/no-misused-promises': [KIT_SHELF_IGNORE],
  '@typescript-eslint/no-misused-spread': [
    'uikit/src/design/Inspector/TextSection.tsx',
    'uikit/src/design/typing.ts',
    'uikit/src/masters/MastersRow/MastersRow.tsx',
    KIT_SHELF_IGNORE,
  ],
  '@typescript-eslint/no-non-null-assertion': [
    'uikit/src/components-page/sections.ts',
    'uikit/src/main.tsx',
    'uikit/src/start/useFolderDrop.ts',
    'uikit/src/ui/ToastRegion/toastQueue.ts',
  ],
  '@typescript-eslint/no-unnecessary-boolean-literal-compare': [
    'uikit/src/book/demo/dropPlaces.ts',
  ],
  '@typescript-eslint/no-unnecessary-template-expression': [
    'uikit/src/book/demo/useSpreadCarry.ts',
  ],
  '@typescript-eslint/no-unnecessary-type-arguments': [
    'uikit/src/masters/demo/MasterText.tsx',
  ],
  '@typescript-eslint/no-unnecessary-type-conversion': [KIT_SHELF_IGNORE],
  '@typescript-eslint/no-unnecessary-type-parameters': [
    'uikit/src/cover/BookSettings/parts.tsx',
    KIT_SHELF_IGNORE,
  ],
  '@typescript-eslint/no-unsafe-assignment': [KIT_SHELF_IGNORE],
  '@typescript-eslint/prefer-regexp-exec': [KIT_SHELF_IGNORE],
  '@typescript-eslint/prefer-string-starts-ends-with': [
    'uikit/src/book/demo/custom.ts',
    KIT_SHELF_IGNORE,
  ],
  'no-irregular-whitespace': ['uikit/src/design/Inspector/master.ts'],
  'prefer-const': [KIT_SHELF_IGNORE],
  'react-hooks/immutability': [
    'uikit/src/book/Flatplan/Flatplan.tsx',
    'uikit/src/design/Inspector/TextSection.tsx',
    'uikit/src/settings/Hosting/SetupWayView.tsx',
  ],
  'react-hooks/preserve-manual-memoization': [
    'uikit/src/frame/Table/useCamera.ts',
  ],
}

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
      // The kit: only its source is linted (tests excluded as in src).
      'uikit/*',
      '!uikit/src',
      'uikit/src/**/*.{js,d.ts}',
      'uikit/src/**/*.{test,spec,bench}.{ts,tsx}',
      'uikit/src/**/*.test-helpers.ts',
      'uikit/src/**/{testing,__tests__,__mocks__}/**',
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
    files: KIT_FILES,
    rules: Object.fromEntries(KIT_RULES_OFF.map((rule) => [rule, 'off'])),
  },
  ...Object.entries(KIT_RULE_DEBT).map(([rule, files]) => ({
    files,
    rules: { [rule]: 'off' },
  })),
  {
    // The same limit and baseline for the kit source.
    files: KIT_FILES,
    // fv2-kit-shelf-split splits mountShelf; drop this ignore after it merges
    ignores: [...KIT_IGNORES, KIT_SHELF_IGNORE],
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
