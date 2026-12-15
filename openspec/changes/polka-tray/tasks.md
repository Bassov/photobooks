## Implementation

- [ ] 1. Door lines `Tray`, `trayModel`, `trayFolder` in `kitFrame.ts` (+ `FRAME_MODULES`, door test); the kit
      `Tray`'s type-only `exactOptionalPropertyTypes` fixes.
- [ ] 2. `tray/trayPhotos.ts`: spread-only placed set, `TrayPhoto` list, fill order, sort mapping (+ test).
- [ ] 3. `tray/useTrayRun.ts`: run and left-out from today's stores (+ test).
- [ ] 4. `tray/trayPrefs.ts`: the tile height under `photobooks.polka.tray.v1` (+ test).
- [ ] 5. `tray/TrayHost.tsx` + `slots/Tray.tsx`: folder menu, tick, carry, replace, fill, height (+ test).
- [ ] 6. `e2e/polka-tray.spec.ts`: T1–T8.

## Manual test scenarios

1. Make a book from a 12-photo folder: the tray shows 12 tiles, the counts, the folder name.
2. Sort menu, Unplaced on, a tick click opens the spread with the photo picked.
3. Drag the tray's top line up, reload: the height holds.
