## Implementation

- [x] 1. Asset scope in `assetSources.ts`; session files per book (`bookSwitchState.test.ts`).
- [x] 2. Scoped thumb entries, scope binding and left-book read stop in `thumbCache.ts` (`bookSwitchState.test.ts`).
- [x] 3. Scoped tier keys and abort on scope change in `tierCache.ts`; `tierDisplay.ts` drops shown pictures and late swaps (`bookSwitchState.test.ts`).
- [x] 4. `readSource` reads the session file for the open book's own record only (`startExportSite.test.ts`).
- [x] 5. e2e: two books with equal ids, tiles and saved PDF by pixels, folder readable and gone (`e2e/polka-book-switch-photos.spec.ts`).

## Manual test scenarios

1. Book A from a folder of red photos; an empty book; reload; book B from a folder of blue photos with the same file names (equal ids). Books → A → B → A → B: each shows its own colour.
2. B's PDF: blue photos, no red.
3. B's folder removed: A → B: B's tiles never red; B's PDF has no red.
