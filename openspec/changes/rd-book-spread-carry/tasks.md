## Implementation

- [x] 1. `bookOps.moveTo` + `useBookOps().moveSpread` (one Undo step, toast) — e2e `a click on the line moves 19–20 before 9–10`
- [x] 2. `useSpreadCarry` hook (press on label row, 4 px, follow, gap target minus own sides, drop, Esc / back, held scenario start) — e2e `no line at the forbidden places`, `a press on the label row carries after 4 px`
- [x] 3. `CarriedSpread` component (lifted paper, back flight) — e2e `the lifted paper`, `Esc`
- [x] 4. `Flatplan` / `FlatplanCell`: `source`, `gapWord`, `onCarry`; CSS source 32 %, grab cursor — e2e `its own place stays at 32 %`
- [x] 5. `BookDemo` wiring and `spreadCarry` start; scenario WB06 — `06-spread-carry.ts`
- [x] 6. `e2e/kit-next-book-spread-carry.spec.ts` — 8 passed locally

## Manual test scenarios

1. `#/full/spread-list-panel?scenario=Spread carried`: lifted paper, own place faint, a line with no word; click drops → order changes, toast `Undo` puts it back.
2. `#/full/spread-list-panel?scenario=Book`: drag a label row; Esc → back; `Shuffle` click still shuffles.
