## Implementation

- [x] 1. Door: `LayoutThumb` held back (design 8: the kit part fails the app's strict typecheck, `uikit/**` off limits); the tile is composed from `ui/Toolbar` `LayoutThumb` + `Tooltip` through `kit.ts` (e52df2f5).
- [x] 2. `layouts/thumbs.ts` (+ test): engine layout → kit `Layout`, single page (`thumbs.test.ts`).
- [x] 3. `layouts/useLayoutsBar.tsx` (+ test): row, Shuffle, take, tray toast, keys (`useLayoutsBar.test.tsx`).
- [x] 4. `slots/Spread.tsx`, `SpreadHost.tsx`: `onShuffle` to the kit `SpreadBar` (`SpreadHost.test.tsx` "layouts given").
- [x] 5. `layouts/testing/layoutsTestApi.ts` (+ test) and `e2e/polka-layouts-bar.spec.ts`: Y1, Y2, Y5, Y6 at both sizes (10/10 green).

## Manual test scenarios

1. Open a spread with 2 photos in Arrange: three tiles, the present one pressed; Shuffle walks them; Undo names `Change the layout`.
2. Open an empty spread: no tiles, Shuffle off.

problem (harness): `pnpm agent manual-qa` stops at the welcome screen (the header intercepts the start click), so neither scenario ran there. Both are covered by `e2e/polka-layouts-bar.spec.ts` (Y1, Y2 for 1; "Y6 no photo" for 2), 10/10 green at 1440 × 900 and 1024 × 768.
