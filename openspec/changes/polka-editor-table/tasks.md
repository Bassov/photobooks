## Implementation

- [x] 1. `frame/TableArea.tsx` in `EditorScreen`'s table slot: kit `Table`, camera on a spread (spread-size box,
      `camera.ts` fit room), still elsewhere; overlays in `bars`. — `TableArea.test.tsx`, e2e E8 (1176a3c3)
- [x] 2. `frame/status.ts`: today's pill sentences on the table's status line, `filmstrip` → `tray`. —
      `status.test.ts`, e2e E7 (1176a3c3)
- [x] 3. `frame/Toasts.tsx`: the editor's toast region above the tray (kit's place); the bar no longer holds it. —
      `Toasts.test.tsx`, e2e E7 (1176a3c3, 6ce65594)
- [x] 4. `frame/keyFont.ts`: the bar loads the key face on mount (E4 flake). — `keyFont.test.ts`, E4 10/10
      `--repeat-each=10` (1176a3c3)
- [x] 5. `frame/testing/frameTestApi.ts` e2e seam (open a spread, a status sentence, a toast). —
      `frameTestApi.test.ts` (6ce65594)
- [x] 6. `e2e/polka-editor-frame.spec.ts`: E2, E5, E6, E7, E8, E10. — 7/7 green with the bar spec (1176a3c3)

## Manual test scenarios

1. `?ui=polka&testLibrary`: the editor opens on the whole book; the table is empty, no status line, no sideways
   scroll at 1024 and 880 wide.
2. Open a spread (seam), Ctrl + to zoom, hold Space and drag: the view pans; press H, drag: pans; Esc ends the hand.
3. A toast stands above the tray; a second replaces it.

`pnpm agent manual-qa` (2026-12-15): problem 1–3, harness: the run drives the old start path and the welcome
screen's header intercepts the `start-session` click before any editor (no `?ui=polka` route). Covered instead by
`e2e/polka-editor-frame.spec.ts`: 1 → E5 + E7 (no line for an announcement), 2 → E8, 3 → E7; all green locally.
