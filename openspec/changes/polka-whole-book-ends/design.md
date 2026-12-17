## Decisions

1. `PlanHost` passes the kit's `singlePages`: the kit draws the half paper, the notes, `Page 1` names and the two sentences (`staysWords`), and calls no `onMove` at the ends. Kit parts and tokens only; no new tokens; skill `ui-review` before push.
2. The sentences stand in the whole book's own line (`.pk-fp-status`, where `Pages … moved …` stands, B4), not via `frame/status.ts`, which shapes the table's line the whole book does not show; S10 parity is the kit's line.
3. `moveBy` refuses a single end as source or target (no dispatch), so N4 holds without the kit's guard. `useSpreadCarry` already refuses the ends (P11c).
4. `useMeasure` measures a pair cell (`:not([data-side])`); with only single pages, the half paper × 2.
5. Delete: photos that left = distinct placed assets before minus after (`placementCountByAsset`); wording by §4, the neighbour named when its page count changed and it lost photos. Add / Duplicate unchanged (the engine lays the old end out again).

## Touch-set & Test Plan

- Files: `src/polka/plan/PlanHost.tsx`, `src/polka/plan/planKeys.ts`, `src/polka/plan/spreadActions.ts` (+ unit tests), `e2e/polka-whole-book-ends.spec.ts` (new).
- Reuse: kit `Plan`, core `getSinglePageSide` / `pageLabel` / `placementCountByAsset`, e2e `fixtures/polkaBookSettings`, `fixtures/paintProbe`.
- Tests: unit `moveBy` ends, delete words; e2e N1–N6 (paint for ring, row, toast).
