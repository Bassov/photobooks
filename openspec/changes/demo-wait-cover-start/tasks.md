## Implementation

- [x] 1. `toneOf` (`cover/photoTone.ts`) + unit test
- [x] 2. `CoverFace` and `EndpaperImage`: `Picture`, ground per design
- [x] 3. `BookTile`, `EmptyBook` (+ `.pk-print-photo`), `Making` (tiles, ghost)
- [x] 4. `hold` on cover / start scenarios; `Cover photo arriving`, `Cover arriving`
- [x] 5. `e2e/kit-next-demo-wait-cover.spec.ts`: check 6 (pixels), check 3

## Manual test scenarios

1. `/uikit/next/#/full/cover-editor?scenario=Cover%20photo%20arriving`: the front is dark teal-grey `rgb(30, 37, 38)` with the white title, spine and back the cloth; `‹ Whole book`: the Cover cell the same.
2. `/uikit/next/#/full/recents-home?scenario=Cover%20arriving`: the first tile is the tone with the title; the other eight covers show.
3. `/uikit/next/#/full/recents-home?scenario=Books`: covers show; search `Ruby`, clear it: the Thailand cover is there at once.

Evidence (kit-only change: the manual-qa agent waits for the prod editor shell and cannot drive kit pages):

- 1 OK — `e2e/kit-next-demo-wait-cover.spec.ts` "the Cover screen …" and "the Whole book`s Cover cell …" (pixels, 1440 × 900, fade on).
- 2 OK — same spec, "the Books tile …" (tone + title in pixels; the eight files `there`).
- 3 OK — same spec, check 3 "the Books tile drawn again …" (opacity 1, `data-still` at insertion).
