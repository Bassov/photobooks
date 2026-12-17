## Implementation

- [x] 1. `size/small.ts`: handle hit test (quarter of a side under 30 px, nearer wins) + test.
- [x] 2. `move/snap.ts` `snapSize` (moving edges, same words) + test.
- [x] 3. `size/useSize.ts`: sizing session, text minimum, held set store, one step / Esc + test.
- [x] 4. `turn/useTurn.ts`: the table's turn (place, cursor, angle, status, one step / Esc) + test; `frame/status.ts`
      lets `Angle N°` through.
- [x] 5. Wiring in `select/usePress.ts` (handle grab, `turn`) and `select/SelectLayer.tsx` (held set) + tests.
- [x] 6. `e2e/polka-design-size-turn.spec.ts`: F3 sizing half, F5, F6, F10, F11, F12.

## Manual test scenarios

1. Design on pages 2–3: drag a corner handle of a picked frame; Ctrl Z returns it in one step; Esc while held
   restores it.
   - OK (e2e): `pnpm agent manual-qa` stopped before the editor shell, so this was checked by
     `e2e/polka-design-size-turn.spec.ts` "Shift keeps the proportions…" and "F11 frame-resize-esc" (one step
     `Size frame`, Esc restores with no step), run 2026-12-17.
2. Hover just outside a corner: the turn cursor; drag: the frame turns, the status line reads `Angle N°`.
   - OK (e2e): checked by `e2e/polka-design-size-turn.spec.ts` "F5 Turning, 6°…" and "F5 The cursor at each
     corner" (kit cursor at each corner, `Angle 6°`, one step `Turn frame`), run 2026-12-17.
