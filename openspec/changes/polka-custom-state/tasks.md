## Implementation

- [x] 1. `src/core/templates/customState.ts`: `isCustom(book, spreadId, saved?)` over the layout's slot boxes (catalog or saved), 0.5 mm per side, count check; export from `src/core/index.ts`. Evidence: `src/core/templates/customState.ts`, `src/core/index.ts`; stryker:diff green.
- [x] 2. `src/core/templates/customState.test.ts`: 0.49 / 0.5 / 0.51 mm on each side, count differs, back on layout, no layout, saved layout found / missing / other page count, text frames ignored, unknown spread. Evidence: 22 tests green.

## Manual test scenarios

N/A: core only, no UI (P16b brings the screen).
