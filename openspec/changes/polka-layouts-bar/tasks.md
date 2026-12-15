## Implementation

- [ ] 1. Door: `LayoutThumb` in `kitBook.ts` and `BOOK_MODULES`; `kitBook.test.ts` count.
- [ ] 2. `layouts/thumbs.ts` (+ test): engine layout → kit `Layout`, single page.
- [ ] 3. `layouts/useLayoutsBar.ts` (+ test): row, Shuffle, take, tray toast, keys.
- [ ] 4. `slots/Spread.tsx`, `SpreadHost.tsx`: `onShuffle` to the kit `SpreadBar` (+ test).
- [ ] 5. `layouts/testing/layoutsTestApi.ts` (+ test) and `e2e/polka-layouts-bar.spec.ts`: Y1, Y2, Y5, Y6 at both sizes.

## Manual test scenarios

1. Open a spread with 2 photos in Arrange: three tiles, the present one pressed; Shuffle walks them; Undo names `Change the layout`.
2. Open an empty spread: no tiles, Shuffle off.
