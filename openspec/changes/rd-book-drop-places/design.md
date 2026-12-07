## Decisions

1. `useCarry` targets gain `page`, `gap`, `cover` (tray photos only) and `full` (a full spread: no mark, but its drop must be told apart from a drop on nothing to show the six-photo toast). A scenario's `over` may be a selector: the page drops exist only while carrying, so a held start is aimed at a box and its target read a frame later.
2. `SpreadPaper` draws `PageDrop`s on frameless pages while tray photos are carried (`DropsContext` from `BookDemo`), none on a full spread.
3. `gapAt` (`demo/dropPlaces.ts`) reads the cells' boxes; cells step aside by `translate` on their children, so those boxes stay put.
4. `relaid(n)`: the first of the ten layouts with n frames, else per-page grids. Table: a `useArrange` step (`layout` in its state, so Undo restores); whole book: a `bookOps` change with Undo.
5. A gap drop inserts a spread of the photos (≤ 6; 120-page rule) with an Undo toast; a cover drop sets the cover photo (`CoverContext` provider), no toast.

## Touch-set & Test Plan

| Path                                                                 | Why                 |
| -------------------------------------------------------------------- | ------------------- |
| `uikit/next/src/book/DropWord/DropWord.tsx`                          | new                 |
| `uikit/next/src/book/DropWord/DropWord.css`                          | new                 |
| `uikit/next/src/book/PageDrop/PageDrop.tsx`                          | new                 |
| `uikit/next/src/book/PageDrop/PageDrop.css`                          | new                 |
| `uikit/next/src/book/InsertLine/InsertLine.tsx`                      | new                 |
| `uikit/next/src/book/InsertLine/InsertLine.css`                      | new                 |
| `uikit/next/src/book/demo/dropPlaces.ts`                             | new                 |
| `uikit/next/src/book/demo/useCarry.ts`                               | targets             |
| `uikit/next/src/book/demo/useArrange.ts`                             | relayout step       |
| `uikit/next/src/book/demo/bookOps.ts`                                | add / new spread    |
| `uikit/next/src/book/demo/BookDemo.tsx`                              | wiring, toasts      |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`                    | page drops          |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`                          | line, aside         |
| `uikit/next/src/book/Flatplan/Flatplan.css`                          | wrap positioned     |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`                  | aside, cover target |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`                  | `aside` prop        |
| `uikit/next/src/book/scenarios/drag-place-replace/04-drop-places.ts` | DP04, DP05, DP07    |
| `e2e/kit-next-book-drop-places.spec.ts`                              | B6 checks           |

e2e: real pointer at 1440 × 900, the Done-when pins. Tokens: `--yellow`, `--shadow-contact`, `--r-sm`, `--r-in`, `--t-move`, `--ease-spring`.
