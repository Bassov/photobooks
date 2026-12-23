## Implementation

- [x] 1. Gate helper `e2e/fixtures/polkaGestureGate.ts`: painter book open, listener timing, `withinBudget` (LoAF, handler p95, INP); used by every `e2e/polka-*-perf.spec.ts`, commit c4c2c3ec.
- [x] 2. `e2e/polka-photos-perf.spec.ts`: place from the tray, multi-drop, swap, crop pan, straighten.
- [x] 3. `e2e/polka-frames-perf.spec.ts`: frame move and resize on a dense spread, marquee and group move, Mat over 40 spreads.
- [x] 4. `e2e/polka-table-perf.spec.ts`: zoom and hand pan with rulers, guide from the ruler, turning 40 spreads.
- [x] 5. `e2e/polka-text-perf.spec.ts`: typing INP, live captions swaps, page numbers show and reorder.
- [x] 6. Red proof: an 80 ms busy loop in each gesture's handler turns its gate red in `e2e/polka-photos-perf.spec.ts`, `e2e/polka-frames-perf.spec.ts`, `e2e/polka-table-perf.spec.ts`, `e2e/polka-text-perf.spec.ts` (numbers in the PR body; scratch loops reverted before c4c2c3ec).

## Manual test scenarios

N/A — e2e perf gates only; no product behaviour changes.
