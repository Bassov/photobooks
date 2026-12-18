## Implementation

- [x] 1. `ShelfCtx` + `makeCtx` (`shelfCtx.ts`); books, label, hits modules (68d85b14)
- [x] 2. Layout: `shelfLayout`, `shelfRow`, `shelfStrip`, `shelfPile` (68d85b14)
- [x] 3. Choosing / input: `shelfSelect`, `shelfPointer`, `shelfKeys`, `shelfMap` (68d85b14)
- [x] 4. `shelfCredits`, `shelfStart`; `shelf.ts` ≤ 400 lines (211), same exports and import order (68d85b14; `src/shelf/kit.test.ts` green)
- [x] 5. `engine.ts`, `reader.ts`, `book3d.ts` functions ≤ 15 (68d85b14)
- [x] 6. Complexity before/after measured (every function in `uikit/src/shelf/site/**` ≤ 15: max 65 → 15); dist stylesheet byte-equal to the base build (`cmp` of `uikit/dist/assets/style.css`)

## Manual test scenarios

N/A: pure refactor with no visible change; the shelf's unit tests and kit/site e2e specs lock behaviour.
