## Implementation

- [x] 1. `readWalkInPortions` lists walked files in slices of 400 with a yield between (`src/editor/session/bookFromFolder.ts`; `src/editor/session/bookFromFolder.test.ts` "a big portion is listed a slice at a time", "the first slice of a big portion…", "a book opened between two slices…").
- [x] 2. Read beat 2 s from 2,000 photos, 3 s from 5,000; a save's settle during the read tells the editor now and the tray at the next beat, and a drained list keeps that beat (`src/editor/bookStore.ts`; `src/editor/bookStore.readPace.test.ts`).
- [x] 3. The strip's section name follows the deferred `arriving`, so the read's end is no urgent strip render (`uikit/src/frame/Tray/TrayTiles.tsx`; covered by `uikit/src/frame/Tray/Tray.test.ts` section labels).
- [x] 4. `useFrameNarrow` takes its first width from the ResizeObserver (rendered at once, so a narrow frame's first paint is narrow), not a layout-effect `offsetWidth` read (`uikit/src/frame/TopBar/useFrameNarrow.test.ts`).

## Manual test scenarios

1. Polka, Choose a photo folder… with the 8,333-photo test folder at 4x CPU: the editor opens, the strip fills, wheel scrolling and hovering the strip stay responsive through the read (`e2e/polka-big-folder.spec.ts` input p95 40 ms of 106 inputs, all limits green). DOM-measured, no screenshot.
