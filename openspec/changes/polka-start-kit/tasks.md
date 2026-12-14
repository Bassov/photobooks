## Implementation

- [x] 1. `BookTile` `face` / optional `cover`; `start/demo/face.tsx` for the sample; callers pass it. (f4515b02; e2e `kit-next-start-books`, `kit-next-start-r54-tile-face`, `kit-next-demo-wait-board` unedited)
- [x] 2. `EmptyBook` / `FirstRun` / `UnsupportedScreen` `prints`; `PRINTS` with `tone`; demos pass it. (f4515b02; `kit-next-start-shell`, `kit-next-start-unsupported`, `kit-next-book-no-photos` unedited)
- [x] 3. `StartBar` pure with `off`; `start/demo/DemoStartBar.tsx`; `MoreMenu` `off`. (f4515b02; `kit-next-start-menu`, `kit-next-frame-*`, `kit-next-demo-fix-start-shortcuts` unedited)
- [x] 4. `useFolderDrop` `onMakeBook(folder, data)`; `UnsupportedDemo` → `start/demo/` (callers follow). (f4515b02; `kit-next-start-drop` unedited)
- [x] 5. `src/polka/kitStart.ts` + test; T1 second door + test; dep-cruiser rules; knip entry; `uikit/src/start/README.md`. (f4515b02; `src/polka/kitStart.test.ts`, `scripts/check-polka-tree.test.mjs`; planted import → `kit-start-stays-closed` error, removed)

## Manual test scenarios

N/A: no change of look (prep); the kit's e2e stand as the check (148/148 passed unedited, no new baseline).
