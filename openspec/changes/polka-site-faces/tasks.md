## Implementation

- [x] 1. `src/shelf/faces/faceOf.ts`: `FaceOf` by shape, `pageOf` view mapping, endpaper face, lazy mount, `dispose`
      (`faceOf.test.tsx` `pageOf`, `faceOf` blocks).
- [x] 2. `src/shelf/faces/PageFace.tsx`: one React root per face around `SiteSlide`'s `PageFace`, every `<img>`
      through `arrive`, scaled to the paper (F1, F3, "draws the page res px wide").
- [x] 3. Unit tests F1, F3, view mapping, single pages, lazy mount, `dispose` (`src/shelf/faces/faceOf.test.tsx`,
      13 tests; `stryker:diff` 82 killed, 0 survived).
- [x] 4. `knip.json`: one entry `src/shelf/faces/faceOf.ts!` (`PageFace.tsx` reached by its `import()`).

## Manual test scenarios

N/A: nothing mounts a face until P48a (F2 is its e2e).
