## Implementation

- [ ] 1. `size/small.ts`: handle hit test (quarter of a side under 30 px, nearer wins) + test.
- [ ] 2. `move/snap.ts` `snapSize` (moving edges, same words) + test.
- [ ] 3. `size/useSize.ts`: sizing session, text minimum, held set store, one step / Esc + test.
- [ ] 4. `turn/useTurn.ts`: the table's turn (place, cursor, angle, status, one step / Esc) + test; `frame/status.ts`
      lets `Angle N°` through.
- [ ] 5. Wiring in `select/usePress.ts` (handle grab, `turn`) and `select/SelectLayer.tsx` (held set) + tests.
- [ ] 6. `e2e/polka-design-size-turn.spec.ts`: F3 sizing half, F5, F6, F10, F11, F12.

## Manual test scenarios

1. Design on pages 2–3: drag a corner handle of a picked frame; Ctrl Z returns it in one step; Esc while held
   restores it.
2. Hover just outside a corner: the turn cursor; drag: the frame turns, the status line reads `Angle N°`.
