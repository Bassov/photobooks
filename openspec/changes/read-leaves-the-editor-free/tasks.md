## Implementation

- [x] 1. Book store: a pool channel (`subscribeBookPool`) hears every publish; during a read the general listeners catch up at most every 500 ms (`bookStore.readPace.test.ts`, 50e01bc4).
- [x] 2. Book store: past the first screen of a read (100 photos) the store flushes on a 250 ms beat, takes all pending ids and meta, and merges waiting asset patches into that beat (`bookStore.readPace.test.ts`, `bookStore.waitingPatches.test.ts`, 50e01bc4).
- [x] 3. `getAssetTimeMs` caches the parsed time per asset record (`bookStore.readPace.test.ts`, 50e01bc4).
- [x] 4. `useCalm`: a read's tray inputs (book, sizes, read and check counts) reach the tray in one shared transition per beat; an edit outside a read and a run's start or end go at once (`useCalm.test.ts`, `useTrayRun.test.ts`, `TrayHost.test.tsx`, 50e01bc4, 20ee2ad5).
- [x] 5. `useRemove` keeps its `leaving` ids' identity, so the tray's row cache stays (`useRemove.test.ts`, 50e01bc4).

## Manual test scenarios

1. A folder of 1,405 photos (`2024-01/day-*` of the big folder), during the read: a photo placed on pages 2–3, Ctrl Z, the strip scrolled with the wheel, Design and back to Arrange, all while the read ran. Seen: tiles kept arriving (505 of 536 while scrolling, 584 of 633 in Design), the count only rose (0, 88, 273, 797, 902, 1174, 1405), the end held 1,405 photos with none twice, the frame empty after the undo. Screenshots: `walk-1-reading.png`, `walk-2-placed.png`, `walk-3-scrolled.png`, `walk-4-design.png`, `walk-5-done.png`.
