## Implementation

- [x] 1. `resolveText.ts`: `{spread}` prints `pageLabel(index, spreadCount)` of the spread found by id; `''` when not in the book (`src/core/text/resolveText.test.ts`).
- [x] 2. Path tests: screen (`resolveText.test.ts` via `resolveSpread`), PDF (`src/core/pdf/paintPdf.spreadTag.test.ts`), site (`src/site/export/buildSiteTree.spreadTag.test.ts`).
- [x] 3. `layout-geometry` delta: Live captions names `{spread}`.

## Manual test scenarios

N/A: core only, no UI (no `{spread}` chip); covered by the unit tests above.
