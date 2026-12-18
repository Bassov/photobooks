## Implementation

- [ ] 1. `ShelfCtx` + `makeCtx` (`shelfCtx.ts`); books, label, hits modules
- [ ] 2. Layout: `shelfLayout`, `shelfRow`, `shelfStrip`, `shelfPile`
- [ ] 3. Choosing / input: `shelfSelect`, `shelfPointer`, `shelfKeys`, `shelfMap`
- [ ] 4. `shelfCredits`, `shelfStart`; `shelf.ts` ≤ 400 lines, same exports and import order
- [ ] 5. `engine.ts`, `reader.ts`, `book3d.ts` functions ≤ 15
- [ ] 6. Complexity before/after measured (every function in `uikit/src/shelf/site/**` ≤ 15); dist stylesheet equal to the base build

## Manual test scenarios

N/A: pure refactor with no visible change; the shelf's unit tests and kit/site e2e specs lock behaviour.
