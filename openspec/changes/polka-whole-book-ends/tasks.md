## Implementation

- [x] 1. `PlanHost`: `singlePages` to the kit `Plan`; `useMeasure` on a pair's cell (`PlanHost.test.tsx` "measures a pair on a pair cell").
- [x] 2. `planKeys.moveBy`: no `moveSpread` with a single end as source or target (`planKeys.test.ts` "the ends keep their places").
- [x] 3. `spreadActions` delete: §4 words, the count of photos that left, the neighbour named (`spreadActions.test.ts`).
- [x] 4. `e2e/polka-whole-book-ends.spec.ts`: N1–N6 (9 tests, green locally).

## Manual test scenarios

1. `?ui=polka&testLibrary`, Arrange, 20 pages: page 1 and page 20 are half paper; Alt ↑ on page 1 says `Page 1 stays the first page`.
2. Delete page 1: the toast counts the photos back in the tray; Undo restores.

manual-qa (2026-12-18): problem — the tool stops at the welcome screen (`start-session` covered by the welcome
header; known harness limit), neither scenario reached the editor. Covered by e2e instead: scenario 1 by
`polka-whole-book-ends.spec.ts` N1 S4/S5 and N4 S10 (Alt at the four places); scenario 2 by N5 (toast count, Undo
deep equal) — 9/9 green locally. ui-review: pass (kit parts only, no new tokens; focus ring painted, keyboard path,
labels `Page 1` / `Shuffle page 1`, Shuffle off in `--ink-3`; layout smoke by the same e2e).
