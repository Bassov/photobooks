## Decisions

1. `SpreadBar`'s `layouts` prop takes `null` for "no layout suits": no picker and no rule after it (`undefined`
   keeps the foundation's sample picker). No new prop; the Studio's `_thai.js` `arrangeGroups` drops the group the
   same way.
2. `BookDemo` passes `null` when `useLayouts` finds no fitting layout (`lay.fitting.length === 0`), which is the
   case for a spread with no photo frame; Shuffle stays off as before.
3. The 4.9 line is appended to the `book-making` note's `What` (shown open on the feature page).
4. R1 = no `book` in the scenario start (`BookDemo` falls back to `BOOK`). crop-in-frame selects 06 (slot 1 of
   pages 7–8's `Custom, 2 frames`, the frame trims it) and CR02's crop moves to slot 1.
5. Pins naming the old start are re-measured on R1: `kit-next-book-paper` PW01, the crop-in-frame block of
   `kit-next-book-arrange-photo`; DP tests keep `HERO_GRID`.
6. UI: reuses `ToolbarRule`, `LayoutPicker` and the bar's existing tokens; adds none. Security, workers: N/A.

## Touch-set & Test Plan

| Path                                                                     | Why                                     |
| ------------------------------------------------------------------------ | --------------------------------------- |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`                           | `layouts={null}` drops picker + rule    |
| `uikit/next/src/book/demo/BookDemo.tsx`                                  | pass `null` when nothing fits           |
| `uikit/next/src/pages/rd-book.ts`                                        | 4.9 note                                |
| `uikit/next/src/book/scenarios/pasteboard-workspace/01-paper.ts`         | R1                                      |
| `uikit/next/src/book/scenarios/pasteboard-workspace/04-layouts-sheet.ts` | R1                                      |
| `uikit/next/src/book/scenarios/crop-in-frame/01-arrange-photo.ts`        | R1, 06 selected                         |
| `e2e/kit-next-demo-book-r87-bar.spec.ts`                                 | new: bar boxes + paint, note, R1 starts |
| `e2e/kit-next-book-paper.spec.ts`                                        | PW01 pins on R1                         |
| `e2e/kit-next-book-arrange-photo.spec.ts`                                | crop-in-frame pins on R1                |

- Reuse: `paintProbe.pixelsAt` for the one-rule paint check.
- Tests: e2e only (kit demo); no unit-testable domain change.
