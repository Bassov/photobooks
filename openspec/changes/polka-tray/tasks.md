## Implementation

- [x] 1. Door lines `Tray`, `trayModel`, `trayFolder` in `kitFrame.ts` (+ `FRAME_MODULES`, door test); the kit
      `Tray`'s type-only `exactOptionalPropertyTypes` fixes.
- [x] 2. `tray/trayPhotos.ts`: spread-only placed set, `TrayPhoto` list, fill order, sort mapping (+ test).
- [x] 3. `tray/useTrayRun.ts`: run and left-out from today's stores (+ test).
- [x] 4. `tray/trayPrefs.ts`: the tile height under `photobooks.polka.tray.v1` (+ test).
- [x] 5. `tray/TrayHost.tsx` + `slots/Tray.tsx`: folder menu, tick, carry, replace, fill, height (+ test).
- [x] 6. `e2e/polka-tray.spec.ts`: T1–T8.

## Manual test scenarios

1. Make a book from a 12-photo folder: the tray shows 12 tiles, the counts, the folder name.
2. Sort menu, Unplaced on, a tick click opens the spread with the photo picked.
3. Drag the tray's top line up, reload: the height holds.

`pnpm agent manual-qa`: problem (harness) — all three stop at the welcome screen's `start-session` click (the
header intercepts it) before the editor opens. The same steps pass in `e2e/polka-tray.spec.ts` at 1440 × 900: 1 →
T1 (rects, counts, painted tiles), 2 → T3 + T6, 3 → T7 (drag, reload, double click).

UI review (`ui-review`): kit primitives only (`Tray`, `Dialog`, toasts), no new colour or button; handle keyboard
(`ArrowUp` 80 → 88), labelled controls and the off reasons on `Fill empty frames` checked in tests; layout and paint
from T1, T3, T5. Minor: a tile with no thumb yet passes `src=""` (kit `TrayPhoto.src` is required).

Security (File System Access): only `showDirectoryPicker({ mode: 'read' })` behind the kit question, read-only, no
new permission or storage of handles here; a refused or closed dialog changes nothing. `localStorage` holds a
clamped number only.
