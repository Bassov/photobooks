## Implementation

- [x] 1. `demo/selection.ts` (press, nudge, `handleHits`) and `demo/useSelection.ts` (state, window keys); `demo/state.ts` start fields — e2e `a click picks a frame…`, `arrows move…`, `rd-design-1 D3`
- [x] 2. `FrameOutline` and `Handles` with their CSS in screen pixels — e2e `FH01 … eight 9 × 9 handles`, `paint`, `screen pixels when the camera zooms`
- [x] 3. `DesignSurface` stage + layer; `DesignDemo` wiring — `e2e/kit-next-design-surface.spec.ts` still green
- [x] 4. Scenarios FH01, FH02, the smallest frame — `scenarios/frame-selection-handles/01-select.ts`
- [x] 5. `e2e/kit-next-design-select.spec.ts` — 7 passed; all `e2e/kit-next*` 293 passed

## Manual test scenarios

1. `#/full/frame-selection-handles?scenario=Frame selected`: hero has a 2 px line and eight handles; arrows move it; Esc lets go.
2. `?scenario=Under the pointer`: `s1` has the 1 px line; moving the pointer onto another frame moves the line.

- OK 1: FH01 still at 1440 × 900 (dev server) shows the hero's 2 px ink line and eight white handles at its corners and middles; interactions covered by e2e (press, Shift press, paper, table, Esc, arrows).
- OK 2: covered by e2e `FH02 Under the pointer` (pointer onto the hero moves the 1 px line; the table clears it). Agent manual-qa cannot drive the kit (harness limit); `pnpm uikit:qa:quick` 63 passed.
