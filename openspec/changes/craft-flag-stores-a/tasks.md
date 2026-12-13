## Implementation

- [x] 1. `src/editor/flagStore.ts` + `flagStore.test.ts` (7 cases; stryker:diff green)
- [x] 2. `guidesView.ts` and `rulersView.ts` onto the helper (`guidesView.test.ts`, `rulersView.test.ts` unchanged, green)
- [x] 3. `gridView.ts` onto the helper, two stores, shared subscribe (`gridView.test.ts`, `layout-grids-*` e2e green)
- [x] 4. `snapHint.ts` onto the helper, pair store (`snapHint.test.ts` unchanged, green)
- [x] 5. `emptyGalleryHint.ts` onto the helper (`emptyGalleryHint.test.ts`, `chromeImportHint.test.ts`, `editor-empty-hints` e2e green)

## Manual test scenarios

N/A: pure restructure, no UI change; existing e2e specs cover guides, rulers, grid/snap and the empty-gallery hint.
