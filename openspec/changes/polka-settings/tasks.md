## Implementation

- [x] 1. Door: open `settings/Library/LibraryRows`, `settings/SectionList/SectionList`,
      `settings/SettingsPage/SettingsPage`, `settings/words` in `kitSettings.ts` and `SETTINGS_MODULES`
      (`kitSettings.test.ts`, `pnpm check:polka-tree`; two type-only kit lines so the app's tsc takes them).
- [x] 2. `settingsStore.ts`, `sections.ts` + `sections/{Library,Site,Shops,Hosting}.tsx` slots
      (`settingsStore.test.ts`, `sections.test.ts`).
- [x] 3. `libraryModel.ts` (access, cache words, reads with a test hold) + Library section (LS01–LS05)
      (`libraryModel.test.ts`, `sections/Library.test.tsx`).
- [x] 4. `SettingsScreen.tsx` + `SettingsLayer.tsx` + `settingsHost.ts` + `settings.css`
      (`SettingsScreen.test.tsx`, `SettingsLayer.test.tsx`).
- [x] 5. `settingsTestApi.ts` and the `PolkaApp.tsx` route (`settingsTestApi.test.ts`, `PolkaApp.test.tsx`).
- [x] 6. `e2e/polka-settings.spec.ts`: L1–L7, L9 (11 passed).

## Manual test scenarios

1. `?ui=polka` with a library; `window.__polkaSettings.open(undefined, 'books')`: Library matches the kit page;
   Back returns to Start with focus on `More`.
2. In a book, open with `back = 'book'`: Back reads `Back to the book`; Esc closes; the book is as left.
3. Change folder… → Choose a folder… → toast `Books are now kept in …`, `Switch back` restores the values.
