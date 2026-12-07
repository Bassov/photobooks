## Decisions

1. New hook `book/demo/useSpreadCarry.ts` (not `useCarry`: its photos and targets do not apply): press on a spread's label row outside `.pk-fp-end`, lift after 4 px, follow, release; Esc flies back. Scenario start `spreadCarry: { index, gap }` holds the hand; the pointer takes it on, a click drops.
2. Target = B6's `gapAt` outside any paper, minus the two gaps beside the own place (no change there, so no line: D10.11). `Flatplan` gets `source` (cell `data-source`), `gapWord` and `onCarry`.
3. In hand: new `book/CarriedSpread/` (in the grid's wrap, z 4 under the line's 5, `aria-hidden`, no pointer): `SpreadPaper` at the cell paper's size, kept at the grab offset; tokens reused from `FlatplanCell` / `Carried` (`--page`, `--r-paper`, `--shadow-lifted`, `--ease-out`); the line is `InsertLine` unchanged.
4. Drop → pure `bookOps.moveTo` through `withUndo` (one step, toast with `Undo`); the cells glide by the existing close-up FLIP.

## Touch-set & Test Plan

| Path                                                                 | Why            |
| -------------------------------------------------------------------- | -------------- |
| `uikit/next/src/book/demo/useSpreadCarry.ts`                         | hook           |
| `uikit/next/src/book/CarriedSpread/CarriedSpread.tsx`                | paper in hand  |
| `uikit/next/src/book/CarriedSpread/CarriedSpread.css`                | its look       |
| `uikit/next/src/book/demo/bookOps.ts`                                | `moveTo`       |
| `uikit/next/src/book/demo/BookDemo.tsx`                              | wiring         |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`                          | props          |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.tsx`                  | source, press  |
| `uikit/next/src/book/FlatplanCell/FlatplanCell.css`                  | source, cursor |
| `uikit/next/src/book/scenarios/spread-list-panel/06-spread-carry.ts` | WB06           |
| `e2e/kit-next-book-spread-carry.spec.ts`                             | B7 checks      |

- Tests: e2e only (no kit unit lane): §6 B7 lines, paint by `pixelsAt`, real drag, Esc, Undo.
