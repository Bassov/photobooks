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

`pnpm agent manual-qa` cannot open Settings (the "…" rows are off until P43c; its harness stops at Start's
welcome), so the scenarios cite the e2e that walks them, 11 passed:

- OK 1: `L5 LS09` (from Start, Back reads `Books`, kit parity, Start's scroll kept, focus on `More`), `L6`.
- OK 2: `L1` (kit parity from a book), `L5 Back and Esc` (the editor's bar is the same element, focus on `More`).
- OK 3: `L4` (question, `Albums`, toast, `Switch back` → `Polka`, 3 books; focus back on `Change folder…`).
