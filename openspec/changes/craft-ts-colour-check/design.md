## Decisions

1. Parse TS/TSX with the `typescript` compiler (`createSourceFile`) and test only string / no-substitution template / template head-middle-tail text: comments, identifiers (`rgb(…)` calls) and code never count. Hex is 3/4/6/8 digits not followed by a word char, so `#title` or `#/feature` do not match.
2. Exempt book / photo content by path (`TS_COLOUR_EXEMPT`, reason per entry), adding `src/site/siteModel.ts` (published paper / endpaper / cover ink). Tests, `*.test-helpers.*`, `testing/` dirs and `.d.ts` are skipped.
3. Remaining hits are capped by `scripts/check-css-tokens.baseline.mjs` (an `.mjs` module, not JSON, so patch coverage counts it). Over the cap fails; under the cap prints a "lower the baseline" note without failing, so parallel lanes that remove colours stay green.
4. Replace only literals in CSS contexts (injected sheets, Tailwind classes) with a `:root` token or theme utility of the identical hex. Exported JS constants (`T`, `SUB`, `BAR`…) stay: consumers use them as raw values and tests compare them.

## Touch-set & Test Plan

| Path                                    |
| --------------------------------------- |
| `scripts/check-css-tokens.mjs`          |
| `scripts/check-css-tokens.baseline.mjs` |
| `scripts/check-css-tokens.test.mjs`     |
| `src/editor/editorChromeTokens.ts`      |
| `src/editor/libraryScreenStyles.ts`     |
| `src/editor/HostingSetup.tsx`           |
| `src/editor/hostingStyles.ts`           |
| `src/editor/SettingsScreen.tsx`         |
| `src/editor/FilmstripDock.tsx`          |

- Gate config: `check-css-tokens.mjs` is the `css-tokens` gate; the change only makes it stricter.
- Tests (unit): fixture tree under `os.tmpdir()` (outside eslint / tsc) covers raw hex / rgb in TS fails, token passes, exempt path passes, baseline ceiling, stale baseline note, comments ignored. e2e: existing paint pins (`kit-tokens`, `frame-context-menu`, `design-tokens`) via `test:e2e:changed:quiet`.
