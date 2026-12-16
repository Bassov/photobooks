## Implementation

- [x] 1. `src/polka/plan/useSpreadCarry.ts` + unit test: the carry, the ends rule, `spreadGapAt`, drop → `moveSpread` (`useSpreadCarry.test.ts`).
- [x] 2. `src/polka/plan/CarriedSpread.tsx`: the hand (kit look, lift and way back) (`CarriedSpread.test.tsx`).
- [x] 3. `src/polka/plan/PlanHost.tsx`: wire the hook into `Plan` (Arrange only) (`PlanHost.test.tsx` "carries a spread…").
- [x] 4. `e2e/polka-whole-book-carry.spec.ts`: B5 (5 tests, green locally).
- [x] 5. `e2e/polka-whole-book-perf.spec.ts`: B6 (green at load ~20; red with the existing T9 at load ~30).

## Manual test scenarios

1. `?ui=polka&testLibrary`, Arrange: press a middle spread's label row, move: paper in hand, yellow line between cells, neighbours aside; drop → moved; Undo → back.
2. Carry, press Esc: the paper flies back, nothing moves.
3. Page 1 and the last page: their rows lift nothing; no line before page 1 or after the last page.

manual-qa: problem (harness) — all three "expected editor-shell visible / observed missing": it waits for the old editor shell, `?ui=polka` has none. Covered by e2e instead: 1 → `polka-whole-book-carry.spec.ts` "the hand, the line…" + "a drop on the line…"; 2 → "Esc: the paper goes back…"; 3 → "page 1 and the last page are not carried" + "no line before page 1…".
