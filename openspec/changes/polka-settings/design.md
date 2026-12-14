## Decisions

1. **Layer, not surface (R3).** `settingsStore` (`useSyncExternalStore`) holds `{ open, section, back }`.
   `SettingsLayer` keeps the standing screen mounted in a `display: contents` holder, `inert` + `visibility:
hidden` while open; Settings is `position: fixed` over the window and scrolls only in `.pk-set-scroll`. Only
   `unsupported` closes it. Back reads `back` while the surface is `editor`, else `books`.
2. **Kit parts only**; no new token: `settings.css` holds the demo's host / question-holder rules as `po-`
   classes on `--paper`, `--ink`, `--font-ui`.
3. **Slots**: a `null` slot is not listed; an unlisted section asked for falls back to the first.
4. **libraryModel** is pure (`libraryAccess`, `cacheWords`: 1024 steps, no decimal from 10) plus `readLibrary()`
   behind a test hold; reads again when the library id, label or access phase changes.
5. **LS05** reuses Start's toast (`library-changed`, `Switch back` → `switchBackLibrary()`, 10 s) on Settings'
   own `ToastRegion`.
6. **Esc** closes only with no dialog / listbox open and no field in hand; focus then goes to the bar's `More`.
7. **Test API** `window.__polkaSettings` (`open`, `close`, `pick`, `holdReads`), guarded as the session's
   (`DEV || VITE_TEST_FIXTURES`): not in the production build.

## Touch-set & Test Plan

- Files (unit tests beside each `src/` module):

| Path                                               |
| -------------------------------------------------- |
| `src/polka/settings/settingsStore.ts`              |
| `src/polka/settings/sections.ts`                   |
| `src/polka/settings/sections/Library.tsx`          |
| `src/polka/settings/sections/Site.tsx`             |
| `src/polka/settings/sections/Shops.tsx`            |
| `src/polka/settings/sections/Hosting.tsx`          |
| `src/polka/settings/libraryModel.ts`               |
| `src/polka/settings/SettingsScreen.tsx`            |
| `src/polka/settings/SettingsLayer.tsx`             |
| `src/polka/settings/settings.css`                  |
| `src/polka/settings/settingsTestApi.ts`            |
| `src/polka/settings/settingsHost.ts`               |
| `src/polka/settings/settingsStore.test.ts`         |
| `src/polka/settings/sections.test.ts`              |
| `src/polka/settings/sections/Library.test.tsx`     |
| `src/polka/settings/libraryModel.test.ts`          |
| `src/polka/settings/SettingsScreen.test.tsx`       |
| `src/polka/settings/SettingsLayer.test.tsx`        |
| `src/polka/settings/settingsTestApi.test.ts`       |
| `src/polka/PolkaApp.tsx`                           |
| `src/polka/PolkaApp.test.tsx`                      |
| `src/polka/kitSettings.ts`                         |
| `src/polka/kitSettings.test.ts`                    |
| `scripts/check-polka-tree.mjs`                     |
| `uikit/src/settings/SectionList/SectionList.tsx`   |
| `uikit/src/settings/SettingsPage/SettingsPage.tsx` |
| `e2e/polka-settings.spec.ts`                       |

- Reuse: `src/editor/projectSession.ts` snapshot and functions, `measureDerivedCacheBytes`.
- Tests: unit (store, slots, access incl. `lost`, cache words, Library, layer, route); e2e L1–L7, L9.
