## Implementation

- [x] 1. M307: crop parts in screen px via `--pk-px` (`spread.css` crop rules, `CropHost` corner look) — `CropHost.test.tsx`, `e2e/polka-crop-place.spec.ts` M306/M307
- [x] 2. M306/M308: `DesignStatus` + `designStatus.ts` on Design's table `over` — `DesignStatus.test.tsx`, e2e
- [x] 3. M308: `usePlaceTray` shows/hides the tray for the choosing — `TrayLineHost.test.tsx`, e2e
- [x] 4. M308: the choosing's Esc in the capture phase, the frame stays picked — `usePlace.test.tsx`, e2e

## Manual test scenarios

1. Design, pages 2–3: pick a photo frame, double click → crop; the status line says the MOVING sentence; wheel over the frame and hold a corner: it stays; Ctrl + to 160 %: corners stay 9 px; Esc ends it, frame still picked.
2. Pick an empty frame; right click → `Place photo…`: the tray opens with tiles, the PLACING sentence; Esc closes the tray, the frame still picked (Photo panel).
3. Pick an empty frame; Photo panel `Place photo…`; click a tile: the photo is placed, the line goes, the tray is a line again.

manual-qa (2026-12-18): problem, all 3 — blocked at the welcome screen (`start-session` covered; the harness cannot open polka's Design). Covered instead by `e2e/polka-crop-place.spec.ts` (3 passed: scenarios 1–3 with paint probes) and the `po-crop-` specs (45 passed).
ui-review: pass — kit `StatusLine` (`role=status`, reduced motion by the kit), no new tokens; layout smoke by the e2e boxes (357 × 28, 9 / 15 px at Fit and 160 %).
