import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import playwright from 'eslint-plugin-playwright'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import vitest from '@vitest/eslint-plugin'
import globals from 'globals'
import tseslint from 'typescript-eslint'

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
    // lint runs with --max-warnings=0: the kit-next specs that call .boundingBox() today (and those in open PRs on
    // 2026-12-07) are left out; a new spec meets the rule. Drop a name once its spec reads through restingBoxes.
    files: ['e2e/kit-next-*.spec.ts'],
    ignores: [
      'e2e/kit-next-{book-arrange-photo,book-folder-access,book-layouts-bar,book-layouts-sheet,book-making,book-making-fly,book-no-photos,book-paper,book-replace-caption,book-templates,buttons,choices,cover-font-missing,design-draw-copy,design-inspector-frame,design-inspector-spread,design-lock-turn,design-move-size,design-photo-states,design-select,design-several,design-small-card,design-small-frames,design-snap-more,design-surface,design-turn-page,design-view,feedback,fields,finish-button,finish-check,finish-grow,finish-hidden-runs,finish-options,finish-pdf-run,finish-sheet,finish-uploads,foundations,frame-menu-narrow,frame-photobar,frame-preview,frame-shell,frame-shortcuts,frame-table,frame-topbar,frame-tray,frame-tray-reading,index,links-cards,lists,masters-row,overlays,pages,rd-foundation-kit-cards,selects,settings-change-folder,settings-connected,settings-keys,settings-library-site,settings-page,settings-r53-forms,settings-setup,settings-setup-run,settings-shop-edit,settings-shops,shelf-book,shelf-map,shelf-one-empty,shelf-phone,shelf-play-full,shelf-preview,shelf-reader,shelf-zoom,start-books,start-drop,start-library,start-menu,start-questions,start-r54-tile-face,start-reading-narrow,start-rename,start-search,start-shell,start-unsupported,toggles,tree,widths}.spec.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector: "CallExpression[callee.property.name='boundingBox']",
          message:
            'Read geometry at rest: resting / restingBoxes from e2e/fixtures/restingBoxes.ts (animationsSettled, one evaluate).',
        },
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
