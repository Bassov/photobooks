## Implementation

- [ ] 1. `bookOps.moveTo` + `useBookOps().moveSpread` (one Undo step, toast)
- [ ] 2. `useSpreadCarry` hook (press on label row, 4 px, follow, gap target minus own sides, drop, Esc / back, held scenario start)
- [ ] 3. `CarriedSpread` component (lifted paper, back flight)
- [ ] 4. `Flatplan` / `FlatplanCell`: `source`, `gapWord`, `onCarry`; CSS source 32 %, grab cursor
- [ ] 5. `BookDemo` wiring and `spreadCarry` start; scenario WB06
- [ ] 6. `e2e/kit-next-book-spread-carry.spec.ts`

## Manual test scenarios

1. `#/full/spread-list-panel?scenario=Spread carried`: lifted paper, own place faint, a line with no word; click drops → order changes, toast `Undo` puts it back.
2. `#/full/spread-list-panel?scenario=Book`: drag a label row; Esc → back; `Shuffle` click still shuffles.
