## Implementation

- [x] 1. `move/snap.ts` (+ test): the product's snap → the kit's `SnapState`, the Spec's words.
- [x] 2. `move/useMove.ts` (+ test): held move with one coalesce key, Esc drop, arrows nudge.
- [x] 3. `select/usePress.ts` (+ test): click, Shift click, let go, marquee, pick mirror.
- [x] 4. `select/SelectLayer.tsx` (+ test), `slots/Select.tsx` keys, `DesignHost.tsx` wiring, `slots.test.ts` line.
- [x] 5. `e2e/polka-design-select.spec.ts`: F1–F4, F10–F12, R5 measure.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open pages 2–3, Design: click a frame (outline, handles), Shift click another (group box),
   drag one (snap line + label), Ctrl Z, press on the table (selection goes).
2. Empty: press on the table with nothing picked: the panel reads `Spread`, nothing drawn.
3. Drag a frame and press Esc before letting go: it returns, Undo has no new step.

`pnpm agent manual-qa` (2026-12-17) did not reach the polka editor: it waits for the old `editor-shell`, and
`?ui=polka` mounts `main.po-root`. The scenarios are covered by Playwright instead:

- OK 1: `e2e/polka-design-select.spec.ts` F1 "Frame selected" (outline and handles), F1 "Three frames" (group box),
  F3 move (snap line and label), F2 (Ctrl Z), F11 arrows (a press on the table lets go).
- OK 2: F11 arrows: with nothing picked the panel reads `Spread`, nothing is selected.
- OK 3: F2: Esc while held returns the frame, and the Undo words stay what they were.
