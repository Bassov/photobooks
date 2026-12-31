## Implementation

- [x] 1. `uikit/src/frame/Tray/TrayTiles.tsx`: a read tile's pop runs once, when its photo is new to the strip (`SettledPop`, the strip's map of when each photo came); unit tests in `uikit/src/frame/Tray/Tray.test.ts` ("a photo read pops in once", red on main's `TrayTiles.tsx`).
- [x] 2. `e2e/polka-big-folder.spec.ts` 1x and 4x run locally: every limit green; 1x input p95 28 and 30 ms (main 40–48 ms).

## Manual test scenarios

1. N/A (task: Browser check N/A; no interface change). The big-folder spec scrolls the strip by the wheel during the 8,333-photo read.
