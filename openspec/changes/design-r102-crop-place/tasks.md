## Implementation

- [x] 1. M307: crop parts in screen px via `--pk-px` (`spread.css` crop rules, `CropHost` corner look) — `CropHost.test.tsx`, `e2e/polka-crop-place.spec.ts` M306/M307
- [x] 2. M306/M308: `DesignStatus` + `designStatus.ts` on Design's table `over` — `DesignStatus.test.tsx`, e2e
- [x] 3. M308: `usePlaceTray` shows/hides the tray for the choosing — `TrayLineHost.test.tsx`, e2e
- [x] 4. M308: the choosing's Esc in the capture phase, the frame stays picked — `usePlace.test.tsx`, e2e

## Manual test scenarios

1. Design, pages 2–3: pick a photo frame, double click → crop; the status line says the MOVING sentence; wheel over the frame and hold a corner: it stays; Ctrl + to 160 %: corners stay 9 px; Esc ends it, frame still picked.
2. Pick an empty frame; right click → `Place photo…`: the tray opens with tiles, the PLACING sentence; Esc closes the tray, the frame still picked (Photo panel).
3. Pick an empty frame; Photo panel `Place photo…`; click a tile: the photo is placed, the line goes, the tray is a line again.
