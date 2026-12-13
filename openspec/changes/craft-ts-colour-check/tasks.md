## Implementation

- [x] 1. TS literal colour scan in `scripts/check-css-tokens.mjs` (`findTsColourHits`, `checkTsColours`) wired into `checkCssTokens` — `scripts/check-css-tokens.test.mjs` "TS colour scan"
- [x] 2. Exempt list with reasons (`TS_COLOUR_EXEMPT`) and product-source filter — test "exempts book / output paths and skips tests"
- [x] 3. Chrome literals moved to identical-value tokens in `editorChromeTokens.ts`, `libraryScreenStyles.ts`, `HostingSetup.tsx`, `hostingStyles.ts`, `SettingsScreen.tsx`, `FilmstripDock.tsx`
- [x] 4. Per-file ceiling baseline `scripts/check-css-tokens.baseline.mjs` — tests "enforces the baseline as a ceiling", "reports baseline entries above the current count"

## Manual test scenarios

N/A — no visible change; existing e2e paint pins cover the replaced colours.
