## Implementation

- [x] 1. `cover/demo/shops.ts`, `cover/demo/spine.ts` (e2e `spec 4.1: the rule gives the table at its five rows`)
- [x] 2. `cover/CoverSet/` (layout rule 4.1, faces, safe frames, spine text) and `cover/TableNote/` (e2e CV01 tests)
- [x] 3. `CoverOpenContext` in `book/FlatplanCell/` (click, Enter); `EditorFrame` view `cover` (e2e open / Enter tests)
- [x] 4. `cover/demo/CoverDemo.tsx`, `scenarios.ts`, scenario file (CV01, CV04, CV20, CV21)
- [x] 5. `e2e/kit-next-cover-screen.spec.ts` (12 passed; all `e2e/kit-next-*` 496 passed)

## Manual test scenarios

1. `/uikit/next/#/full/cover-editor?scenario=Cover` at 1440 × 900: three faces, safe frames, note; `Whole book` returns; a click on the Cover cell opens the screen again.
   - OK (kit-only: agent manual-qa drives the product editor, not the kit; walked by `e2e/kit-next-cover-screen.spec.ts` with real clicks, Enter and paint, and `pnpm uikit:qa:quick` 63/63). ui-review: tokens `--shadow-lifted`, `--r-paper`, `--ink-2`, `--font-ui`; the safe frames' cyan is the kit's print-guide colour (`design/GuideLine`); focus ring 2 px ink on the openable papers; no empty state.
