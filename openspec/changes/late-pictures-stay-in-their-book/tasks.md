## Implementation

- [x] 1. Import: scope at entry; retains, rows, decode result and failure dropped once the book was left + A→B tests (`src/editor/importPhotos.test.ts`).
- [x] 2. JPEG head pass takes the import's scope and writes nothing for a left book + tests (`src/editor/jpegHeadPass.test.ts`).
- [x] 3. Background warm drops a left job's result + tests (`src/editor/thumbBackgroundWarm.test.ts`).
- [x] 4. Cache-miss file resolve keeps no late file; decode re-checks abort + tests (`src/editor/thumbMissDecode.test.ts`).
- [x] 5. Session-asset upgrade and sample thumbs stop for a left book + tests (`src/editor/upgradeSessionAssets.test.ts`, `src/polka/sample/sampleThumbs.test.ts`).
- [x] 6. Spec delta: work finished after the book was left.

## Manual test scenarios

1. Two books with the same file names; switch to B during A's import, back and forth: each shows its own photos (stage-9 walk).
