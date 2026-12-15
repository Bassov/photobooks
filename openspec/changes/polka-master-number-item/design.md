## Decisions

1. Existing ops take a page-number id: `hideParentItem` counts `parent.pageNumbers`; `folioOn` skips hidden or copied ids; `resetParentItem` already clears both. No new op or field.
2. The copy is built in `parentSpreads.ts` (`overrideParentFrame` falls back to the page-number item), at the rect `spreadFolios` draws; `{page}` rules live in the spec delta.
3. `pageNumberFormat.ts` is a leaf (schema types only), re-exported by `pageNumbers.ts`: `resolveText` reads the numbering without the `pageNumbers → parentSpreads → resolveText` cycle.
4. Equal print is proven on the PDF content stream (glyph origin, font, size, codes). N/A: workers, UI, security surface (pure core).

## Touch-set & Test Plan

- Files: `src/core/parentSpreads.ts`, `src/core/pageNumbers.ts`, `src/core/pageNumberFormat.ts` (new), `src/core/text/resolveText.ts`, tests beside them, `src/core/pdf/paintPdf.folioCopy.test.ts` (new). No gate-config edits.
- Reuse: `overrideParentItem` (`placed`), `getSpreadPageCount`, fixtures, `pdfText.test-helpers`.
- Tests: unit C5, C6, guards; PBT byte-identical without folio ids; PDF equal print. No e2e (no UI).
