## Proposal

Roadmap: `docs/roadmap/P5/demo-layouts-fix.md` (scope / Done when / Browser check). Kit-only (`uikit/next/src/**`); no `src/` capability changes, so no spec delta.

### Scope out

- Old/archived kit and prod `src/` layout code (prod's picker already has its own `Contact sheet`).
- Moving or resizing the text frames themselves; a layout whose frame sits wholly inside a text frame keeps it (none of the sample's do).
- Other lanes' files (`design/demo/DesignDemo.tsx`, `book/SpreadPaper/**`, `design/demo/spreadPanel.ts`).

### Delta / Risk

- UI observables locked by e2e: happy (`Contact sheet` 3 × 2 → 6 frames, steppers 4 / 6 / 9), interact (Undo walks back per stepper step), paint (no photo under the title for `Three and one`). Empty: N/A (the spread always has frames).
- On pages 7–8 the contact grid's cells under the title are cut too, so they are not all equal; count and order hold.
