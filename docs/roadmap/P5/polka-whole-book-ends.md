# polka-whole-book-ends

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-whole-book-ends
Status: done

## Scope

`[feature]` P11d of `rd-prod-w2-1` §6 (single first and last page in the whole book; §3.6 "The ends keep their
places", §4 the "…" menu on a single page, Musts N1–N6; N7 dropped by D8). UI ref kit `single-pages`. Lane `plan`.
Off limits: `src/core/**`, `uikit/**`, `src/shelf/**`, `EditorScreen.tsx`, `frame/TableArea.tsx`, `frame/place.ts`,
`src/polka/editor/design/**`, `src/polka/editor/masters/**`, `scripts/check-polka-tree.mjs`, `knip.json`,
`.dependency-cruiser.cjs`.

- [x] `src/polka/plan/PlanHost.tsx`: `side` to the cells; names `Page 1` / `Pages 2–3`.
- [x] `src/polka/plan/spreadActions.ts` (+ unit test): §4 rows as the engine; the delete toast's count = photos
      placed before minus after the op; the neighbour named when its page count changed.
- [x] `src/polka/plan/planKeys.ts` + `src/polka/plan/useSpreadCarry.ts`: `Page 1 stays the first page` /
      `Page N stays the last page` through `frame/status.ts`; Alt+arrow at the ends dispatches nothing.
- [x] `e2e/polka-whole-book-ends.spec.ts`: N1–N6 (paint checks for ring, row, toast).
- **Browser check:** `?ui=polka&testLibrary`, Arrange: page 1 and the last page are half paper with the kit's row;
  Alt ↑ on page 1 says `Page 1 stays the first page`; Delete on page 1 toasts the photos that went back, Undo
  restores.

## Done when

- Typecheck, deps, knip, `pnpm check:polka-tree`, unit tests and stryker ≥ 85 on own files green;
  `e2e/polka-whole-book-ends.spec.ts` covers N1–N6; `e2e/polka-whole-book.spec.ts` and
  `e2e/polka-whole-book-carry.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; PR body lists each Must
  with its test.

## Done

The kit's `Plan` draws the ends once `PlanHost` passes `singlePages` (cells carried `side` since P11a): half paper,
`Page 1`, `Shuffle page 1` with its sign, no carry. The two sentences stand in the whole book's own status line
(`.pk-fp-status`, the kit's `staysWords`, where `Pages … moved …` already stands), not through `frame/status.ts`,
which shapes the table's line; `useSpreadCarry` needed no change (P11c already refuses the ends). `moveBy` refuses a
single end as source or target. B1 of `polka-whole-book.spec.ts` keeps pair-cell parity (the two single cells by
their box only); B8's toast reads `Page deleted.`.
