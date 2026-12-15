## Implementation

- [x] 1. Widen the site's own optional option props passed as possibly `undefined` (`Arrive`, `PageOptions`, `RenderOptions.face`, `SideOptions.face`, `ReaderOptions.fullRoot`, `CoverSpec.color`). Evidence: app `pnpm typecheck` with the eight door lines 308 → 0.
- [x] 2. `engine.ts`: guard every unchecked indexed read; 0 app-strict errors (137 → 0; `engine.test.ts` green).
- [x] 3. `shelf.ts`: same; 0 app-strict errors (67 → 0; `shelf.test.ts` green).
- [x] 4. `reader.ts`, `reading.ts`: same; 0 app-strict errors (48 → 0; `reader.test.ts`, `reading.test.ts` green).
- [x] 5. `book3d.ts`, `map.ts`, `zoom.ts`, `row.ts`: same; 0 app-strict errors (56 → 0; `book3d*.test.ts` green; kit shelf e2e 153/153 unedited).

## Manual test scenarios

N/A — type-only prep, no behaviour or pixel change (kit shelf e2e specs run unedited).
