## Implementation

- [x] 1. `engine.ts`: `geom` reads `book.page`; `planBook` / `buildSpread` / `withCaptions` / renderers pass the book. (`engine.test.ts` `geom`, d0528d8d)
- [x] 2. `engine.ts`: `Face`, `FaceOf`, `RenderOptions.face`, face registry (`dropFaces`, `refaceAt`). (`engine.test.ts` `face`)
- [x] 3. `book3d.ts`: `Book.views` in `viewsOf`; `SideOptions.face`; `upgrade` re-asks faces; `Book3DOptions.face` and drops. (`book3d.faces.test.ts`)
- [x] 4. `reader.ts`: `ReaderOptions.face` passed to its renders; faces dropped on cache trim, rebuilds, destroy. (d0528d8d; kit e2e 104 passed)
- [x] 5. Unit tests: 200 × 250 mm geom and the three formats; `face` given / null / dispose; `views`; zoom re-asks. (`vitest run uikit/src/shelf/site`: 36 passed)

## Manual test scenarios

N/A (no pixel change; kit e2e list run unedited: 104 passed).
