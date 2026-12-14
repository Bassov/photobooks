## Decisions

1. `PlanHost` feeds the kit's `Plan` (it runs `useBookKeys`) from P11a's `planCells`. Kit keys are numbers: a host map
   gives each spread id a stable number; a cell object is reused while its values hold (kit memo). Page 1 is
   `side: "right"`, the last page `"left"` (`Paper` draws the half box).
2. One `ResizeObserver` on a spread cell gives the paper width (fit in the 560 / 210 box); papers outside
   `planWindow`'s rows are `null`. Measurement only, no new decode or render work.
3. Cover = `TileCover` over `bookSummaryFromBook`; endpaper = kit `EndpaperPaper` in the cover cloth, its photo's
   thumb (existing `getThumbUrl`, no new object URLs) in kit `Picture`.
4. `spreadActions.ts`: add after, duplicate, delete (refused at one spread → nothing) + toast `Pages <label> deleted`,
   `Undo` → `undoBook`; Shuffle off.
5. `planKeys.ts`: Alt ↑↓ → `altArrowTarget` → `moveSpread`, the kit's sentence `Pages 7–8 moved before 5–6`.
6. `kitBook.ts` lines `Flatplan/Plan`, `SpreadPaper/PaperBox`, `SpreadPaper/Slot`. If T1 `BOOK_MODULES` refuses
   them: stop, name the line (file off limits).
7. UI: kit parts and tokens only, no new token or CSS; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                   |
| -------------------------------------- |
| `src/polka/editor/slots/Plan.tsx`      |
| `src/polka/plan/PlanHost.tsx`          |
| `src/polka/plan/planCells.ts`          |
| `src/polka/plan/spreadActions.ts`      |
| `src/polka/plan/planKeys.ts`           |
| `src/polka/kitBook.ts`                 |
| `src/polka/kitBook.test.ts`            |
| `src/polka/plan/planCells.test.ts`     |
| `src/polka/plan/spreadActions.test.ts` |
| `src/polka/plan/planKeys.test.ts`      |
| `src/polka/plan/PlanHost.test.tsx`     |
| `e2e/polka-whole-book.spec.ts`         |

e2e: B1 rects/labels/counts vs kit `Book`, B2 hover + menu, B3 Delete/Undo, B4 keys, B7 880 wide, B8 the
`spread-list-panel` behaviours.
