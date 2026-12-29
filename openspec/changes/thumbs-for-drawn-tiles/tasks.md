## Implementation

- [x] 1. A drawn tile asks for its own thumb (`TILE_PICTURES.subscribe`); the whole-gallery effect is gone (`src/polka/editor/tray/TrayHost.tsx`; `TrayHost.test.tsx` "with 1,000 photos fewer than 100 thumbs are asked for").
- [x] 2. A HEIC whose head is a HEIC box is named at import and gets no decode (`src/editor/heicHeadCheck.ts`, `src/editor/importPhotos.ts`; `heicHeadCheck.test.ts`, `importPhotos.test.ts`).
- [x] 3. The tray's warm lane hands a failed decode to its import (`src/polka/editor/tray/stripScroll.ts`; `TrayHost.test.tsx` warm-lane case).
- [x] 4. e2e: a damaged HEIC far from the view is named; a fling to the end paints the tail first; after idle every thumb is stored and a reload shows them (`e2e/polka-thumbs-drawn-tiles.spec.ts`).

## Manual test scenarios

1. One photo: a folder of one JPEG opens, its tile paints.
2. Thousands: 1,000 JPEGs + a HEIC stub; the editor opens at once, the view paints, the HEIC is "1 not added"; a fling to the end paints the end first.
3. All files damaged: a folder of HEIC stubs only; every one is named not added, the tiles stay without pictures, no decode runs.
4. A reload in the middle of the read: the book comes back, the read goes on, the HEIC is named again.
