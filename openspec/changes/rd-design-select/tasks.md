## Implementation

- [ ] 1. `demo/selection.ts` (press, nudge, `handleHits`) and `demo/useSelection.ts` (state, window keys); `demo/state.ts` start fields
- [ ] 2. `FrameOutline` and `Handles` with their CSS in screen pixels
- [ ] 3. `DesignSurface` stage + layer; `DesignDemo` wiring
- [ ] 4. Scenarios FH01, FH02, the smallest frame
- [ ] 5. `e2e/kit-next-design-select.spec.ts`

## Manual test scenarios

1. `#/full/frame-selection-handles?scenario=Frame selected`: hero has a 2 px line and eight handles; arrows move it; Esc lets go.
2. `?scenario=Under the pointer`: `s1` has the 1 px line; moving the pointer onto another frame moves the line.
