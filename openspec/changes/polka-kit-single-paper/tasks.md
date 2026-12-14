## Implementation

- [x] 1. `PaperBox` `side` + `SpreadPaper.css` `[data-side]` rules; tests (`PaperBox.test.ts`: right / left / none
      computed from the CSS, default markup).
- [x] 2. `OnTable` `side`: half paper; tests (`OnTable.test.ts`: 1440 × 900 → 720 / 28, 692 wide).
- [x] 3. Thumb `page` in `ui/Toolbar` + `Toolbar.css`, passed by `book/LayoutThumb`; tests (`LayoutThumb.test.ts`:
      43 × 32, `::after` `none`; default 85 × 32 with its line).

## Manual test scenarios

N/A: no scenario draws a single page or a page thumb until KS2 (kit `[prep]`); the kit's spread and thumb e2e
specs cover the unchanged default (8 specs, 44 tests passed locally).
