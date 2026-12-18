## Implementation

- [x] 1. `placeMadeBook()` shared by the folder making and the sample (`bookFromFolder.ts`; `bookFromFolder.test.ts`).
- [x] 2. The sample is made: reading = host thumbs (`onRead`), sort, place; leave mid-reading clears only its own making (`openSampleBook.test.ts`, `sampleThumbs.test.ts`).
- [x] 3. Sample names `NN.webp` and descriptions (`meta.title`); the tray tile's label reads the description (`trayPhotos.test.ts`).
- [x] 4. e2e `polka-sample-making.spec.ts`; `polka-sample-photos.spec.ts` waits for the making.

## Manual test scenarios

1. `?ui=polka`, `Try the sample trip`: the making shows at once and ends on a filled book (`N of 91 placed`, N ≥ 80).
2. Same, press a key during the making: the whole book shows; it fills.
3. Hover the third tray tile: tooltip `03.webp`.

manual-qa (2026-12-18): problem for 1–3 — the harness's `start-session` click is intercepted on the welcome screen, the editor never shows (harness path, not `?ui=polka`). Evidence instead: `e2e/polka-sample-making.spec.ts` 3/3 and `e2e/polka-sample-photos.spec.ts` 1/1 passed locally (host routed to stand-ins).
