## Decisions

1. Joins `at` and `keepBook` in `demo/joins.ts` (pure session updates); `keepBook` also writes the tile's title and
   pages, so `toBooks` and Books agree.
2. rd-book's frame reads the walk through a ref (the X5 RESUME lesson) and keeps only its own changes: `keepBook`
   from an effect on `book.spreads` / `book.pages` (skipping the spreads it mounted with) and from the bar's
   `onTitle`; `at` from an effect on the view, mode and the spread on the table. BookPart memoises its book on the
   mount-time session: a new object per session change would rerun ops and loop.
3. The making: rd-book's `makingDemo` gains `onMade`; BookPart keeps its own `making` state (a session change while
   it fades does not restart it) and calls `made()` at the end, or at once on mount with `still=1`.
4. Places whose joins are later items (Design, Masters, Cover, Finish) mount under a `null` walk: rd-masters'
   whole book holds a BookDemo that would otherwise write `at`.
5. Preview in the walk only: `PreviewHost` around the frame, slot `PreviewSpread` = `SpreadPaper as="print"` of
   `session.open` at the frame's spread, ≤1296 wide (rd-demo-1 3). No CSS file; nothing outside the demo.

## Touch-set & Test Plan

| File                                         | Why                        |
| -------------------------------------------- | -------------------------- |
| `uikit/next/src/demo/joins.ts`               | `at`, `keepBook`           |
| `uikit/next/src/demo/joins.test.ts`          | units for both             |
| `uikit/next/src/demo/parts/BookPart.tsx`     | making, frame, `null` walk |
| `uikit/next/src/book/demo/BookDemo.tsx`      | walk joins, Preview        |
| `uikit/next/src/book/demo/PreviewSpread.tsx` | Preview's slot             |
| `uikit/next/src/book/Making/MakingDemo.tsx`  | `onMade`, title            |
| `uikit/next/src/frame/TopBar/TopBar.tsx`     | `onTitle`                  |
| `e2e/kit-next-demo-book.spec.ts`             | the joins and "stays one"  |

- Reuse: `SpreadPaper` / `paperOf` / `printed`, `PreviewHost`, `makingDemo`, the X5 ref pattern.
- Tests: units in `joins.test.ts`; e2e 8 cases (making by Skip and with `still=1`, `at`, `toBooks`, title, pages,
  shuffle + Preview paint via `elementFromPoint`, the cross-fade walk); existing book/paper/demo specs unchanged.
