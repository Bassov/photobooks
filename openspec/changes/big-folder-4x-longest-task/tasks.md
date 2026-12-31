## Implementation

- [x] 1. `readWalkInPortions` lists walked files in slices of 400 with a yield between (`src/editor/session/bookFromFolder.ts`).
- [x] 2. Read beat 2 s from 2,000 photos, 3 s from 5,000; a save's settle during the read tells the editor now and the tray at the next beat (`src/editor/bookStore.ts`, `bookStore.readPace.test.ts`).
- [x] 3. The strip's section name follows the deferred `arriving`, so the read's end is no urgent strip render (`uikit/src/frame/Tray/TrayTiles.tsx`).
- [x] 4. `useFrameNarrow` takes its first width from the ResizeObserver, not a layout-effect `offsetWidth` read (`useFrameNarrow.test.ts`).

## Manual test scenarios

1. Polka, Choose a photo folder… with the 8,333-photo test folder at 4x CPU: the editor opens, the strip fills, wheel scrolling and hovering the strip stay responsive through the read (`e2e/polka-big-folder.spec.ts` input p95 46 ms of 104 inputs, all limits green). DOM-measured, no screenshot.
