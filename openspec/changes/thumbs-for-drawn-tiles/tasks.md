## Implementation

- [x] 1. A drawn tile asks for its own thumb (`TILE_PICTURES.subscribe`); the whole-gallery effect is gone (`src/polka/editor/tray/TrayHost.tsx`; `TrayHost.test.tsx` "with 1,000 photos fewer than 100 thumbs are asked for").
- [x] 2. A HEIC whose head is a HEIC box is named at import and gets no decode (`src/editor/heicHeadCheck.ts`, `src/editor/importPhotos.ts`; `heicHeadCheck.test.ts`, `importPhotos.test.ts`).
- [x] 3. The tray's warm lane hands a failed decode to its import (`src/polka/editor/tray/stripScroll.ts`; `TrayHost.test.tsx` warm-lane case).
- [x] 4. e2e: a damaged HEIC far from the view is named; a fling to the end paints the tail first; after idle every thumb is stored and a reload shows them (`e2e/polka-thumbs-drawn-tiles.spec.ts`).

## Manual test scenarios

1. One photo: a folder of one JPEG opens, its tile paints (seen: painted 405 ms after the folder was chosen, no "not added").
2. Thousands: 1,000 JPEGs + a 32-byte HEIC stub; the view paints, the HEIC is "1 not added" with the strip never scrolled; a fling to the end paints the end first, then idle stores all 1,000 and a reload paints at once (seen: `e2e/polka-thumbs-drawn-tiles.spec.ts`, both green).
3. All files damaged: a folder of three HEIC stubs (seen, as on main: no book is made; Start says "Polka found 3 files … none of them is a photo it can open … 3 of the files here are HEIC, which Chrome cannot open").
4. A reload in the middle of the read (seen: 1,001 photos back, the read finished; the HEIC is not named again after the reload, the same on main: a HEIC's failure is kept in no manifest; Follow-up).
