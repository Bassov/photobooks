## Implementation

- [ ] 1. `frame/TableArea.tsx` in `EditorScreen`'s table slot: kit `Table`, camera on a spread (spread-size box,
      `camera.ts` fit room), still elsewhere; overlays in `bars`.
- [ ] 2. `frame/status.ts`: today's pill sentences on the table's status line, `filmstrip` → `tray`.
- [ ] 3. `frame/Toasts.tsx`: the editor's toast region above the tray (kit's place); the bar no longer holds it.
- [ ] 4. `frame/keyFont.ts`: the bar loads the key face on mount (E4 flake).
- [ ] 5. `frame/testing/frameTestApi.ts` e2e seam (open a spread, a status sentence, a toast).
- [ ] 6. `e2e/polka-editor-frame.spec.ts`: E2, E5, E6, E7, E8, E10.

## Manual test scenarios

1. `?ui=polka&testLibrary`: the editor opens on the whole book; the table is empty, no status line, no sideways
   scroll at 1024 and 880 wide.
2. Open a spread (seam), Ctrl + to zoom, hold Space and drag: the view pans; press H, drag: pans; Esc ends the hand.
3. A toast stands above the tray; a second replaces it.
