## Implementation

- [ ] 1. `engine.ts`: `geom` reads `book.page`; `planBook` / `buildSpread` / `withCaptions` / renderers pass the book.
- [ ] 2. `engine.ts`: `Face`, `FaceOf`, `RenderOptions.face`, face registry (`dropFaces`, `refaceAt`).
- [ ] 3. `book3d.ts`: `Book.views` in `viewsOf`; `SideOptions.face`; `upgrade` re-asks faces; `Book3DOptions.face` and drops.
- [ ] 4. `reader.ts`: `ReaderOptions.face` passed to its renders; faces dropped on cache trim, rebuilds, destroy.
- [ ] 5. Unit tests: 200 × 250 mm geom and the three formats; `face` given / null / dispose; `views`; zoom re-asks.

## Manual test scenarios

N/A (no pixel change; kit e2e list run unedited).
