## Decisions

1. `FlatplanCell` `side?` (kind `spread`): `data-side`, name `Page <label>`, only Spec 3.1's `[data-side]` / `[data-sign]` rules. The cell takes no pointer; its half's paper and row do, so the other half is the table.
2. Shuffle's sign by measure: pure `needsSign` (`rowFit.ts`), read by a `ResizeObserver` on the row and the number, and on a label or warning change. Only side cells observe. The cell sets `data-sign` and gives it to `end` via `ShuffleSignContext`.
3. `Plan`: a side cell's `PageShuffle` (word in a span, away while signed, then the tooltip `Shuffle` `S`; name `Shuffle page 1`), menu `Page 1`, no `onCarry`. It is off in the whole book: the demo's Shuffle (`bookOps`, off limits) lays out pairs. Pair cells are untouched. Opt-in by `Plan` `singlePages` (Flatplan passes it): the product's `planCells` already give `side`, and its whole book stays pairs until P11d.
4. `Flatplan`: `side` from `sideOf` (the cache keys on it); the paper is cut as `SpreadOnTable` cuts it (200 %, shifted for a right page), so the fold's shade stays on the bound edge.
5. Scenario 10 wraps `BookDemo` in `EndpapersContext` `{ shown: false }`. Existing tokens only (`--ink`, `--ink-3`, `--r-paper`, `--shadow-object`); `ui-review` before push.

## Touch-set & Test Plan

- Files: `uikit/src/book/FlatplanCell/FlatplanCell.tsx`, `uikit/src/book/FlatplanCell/FlatplanCell.css`, `uikit/src/book/FlatplanCell/rowFit.ts`, `uikit/src/book/FlatplanCell/rowFit.test.ts`, `uikit/src/book/Flatplan/Plan.tsx`, `uikit/src/book/Flatplan/Flatplan.tsx`, `uikit/src/book/scenarios/single-pages/01-book.ts`, `uikit/src/book/scenarios/single-pages/03-notes.ts`, `e2e/kit-single-cell.spec.ts`, `docs/roadmap/P5/polka-kit-single-cell.md`, `docs/roadmap.md` (the item's index line, from `roadmap add`).
- Reuse: `sideOf`, `onSpread`, `pageLayouts`, kit `Tooltip`, `pixelsAt`.
- Tests: `rowFit.test.ts`; e2e S4–S8; the whole book's kit specs and `polka-whole-book` re-run.
