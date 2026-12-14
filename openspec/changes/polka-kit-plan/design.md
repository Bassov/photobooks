## Decisions

1. `Plan` props: `cells`, `paper(cell, index)` (index = spread index), `cover` (front face), `back` (back face),
   `endpaper(side: "front" | "back")` (paper and its picture), `coverNote(narrow)`, `onOpenEndpaper(side)`,
   `shuffleOff(index)`, plus today's `FlatplanProps` minus `book`/`keys`. A `cover` cell with `side: "left"` is the
   back cover (the cell's left half), so `PlanCell.kind` stays the spec's three.
2. Grid child indices are cell positions (gap `l`/`r`, `aside`, tab stops); spread keys are the spread cells' `key`.
   `useBookKeys` is unchanged (front two, back two cells), which the kit's cells are.
3. `SpreadCell` memo compares every prop by identity except the `paper` slot; the wrapper caches a cell per spread
   object (WeakMap reset when masters change), so one changed spread redraws one cell.
4. `FlatplanCell.note?: (narrow) => CellNote | null` (words, accessible name, `said` sentence); the cell still
   measures `narrow` (`useNarrowCell`, own `NOTE_NARROW = 248` in `noteTip.ts`). The endpaper picture comes as the
   cell's children from the slot. `endpapers.ts` owns `EndpaperSide` and types `photos` as `unknown`.
5. `EndpaperPaper` (the `.pk-fp-endpaper` leaves) moves into `Plan.tsx`, exported for the product's slot.

## Touch-set & Test Plan

| path                                           |
| ---------------------------------------------- |
| `uikit/src/book/types.ts`                      |
| `uikit/src/book/Flatplan/Plan.tsx`             |
| `uikit/src/book/Flatplan/Plan.test.ts`         |
| `uikit/src/book/Flatplan/Flatplan.tsx`         |
| `uikit/src/book/Flatplan/take.ts`              |
| `uikit/src/book/Flatplan/useBookKeys.ts`       |
| `uikit/src/book/FlatplanCell/FlatplanCell.tsx` |
| `uikit/src/book/FlatplanCell/noteTip.ts`       |
| `uikit/src/book/FlatplanCell/endpapers.ts`     |
| `uikit/src/book/demo/layouts.ts`               |
| `uikit/src/book/demo/dropPlaces.ts`            |
| `uikit/src/book/demo/useLayouts.ts`            |

- `demo/*`: re-export lines only.
- Tests: `Plan.test.ts` (testing-library): slots per cell kind, labels/notes, `shuffleOff`, the cover note's
  `narrow`. e2e: the kit flatplan specs (`kit-next-book-*`, `kit-next-masters-*`, `kit-next-widths`) unedited.
