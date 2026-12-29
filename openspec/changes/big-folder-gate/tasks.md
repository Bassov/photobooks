## Implementation

- [x] 1. The test library tool makes the big folder: 12,300 files in 30 nested folders, 8,333 photos (200 at 4000 × 3000), 20 HEIC stubs, 3,947 RAW / xmp / video / system files (`buildBigFolder` in `scripts/test-library.mjs`, unit tests in `scripts/test-library.test.mjs`).
- [x] 2. The perf-lane scenario `e2e/polka-big-folder.spec.ts`, plain and at 4x: the folder chosen through the app's walk; editor, first tile, longest task, input p95 and placing measured in the page and judged by the item's limits; the tray scrolled, a tile clicked, a photo placed and undone during the read; the 20 HEIC named not added.

## Manual test scenarios

N/A (no interface change). The same folder by hand in a real Chrome is the Owner's (class 5).
