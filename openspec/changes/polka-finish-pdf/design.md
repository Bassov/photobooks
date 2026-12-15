## Decisions

1. `pdfModel.ts` (pure) gives `PdfCardView`'s props; `optionsOf` / `layoutOf` / `makesOf` move there from
   `useFinish.ts`, `makesOf` by `printCounts`. Sizes by `formatBytes`. The done row's page count is the book's at
   the press, kept by `PdfCard` in a module value (the outcome has sheets only).
2. `usePdfOptions(bookId)` writes `pdfOptions` at each change, `open` included.
3. `PdfCard` owns the card (book, options, check, `finishRuns.pdf`): Save → `startPrint`, failed → `retryPrint`;
   `onOpen` reads the pressed label (`Open cover` → the cover's handle) → `openPrintedPdf`.
4. Security: no new file or blob code; PDF work stays in the existing worker path; the seam calls
   `exposeFinishTestApi` only in the fixtures build.
5. UI: `PdfCardView` fails the app's `exactOptionalPropertyTypes` (kit read only), so no door line; `PdfCard`
   draws it as the view does from the door's closed parts, no new token; `ui-review` before push.

## Touch-set & Test Plan

- Files:
  | `src/polka/finish/pdfModel.ts` |
  | `src/polka/finish/pdfModel.test.ts` |
  | `src/polka/finish/usePdfOptions.ts` |
  | `src/polka/finish/usePdfOptions.test.ts` |
  | `src/polka/finish/PdfCard.tsx` |
  | `src/polka/finish/PdfCard.test.tsx` |
  | `src/polka/finish/FinishHost.tsx` |
  | `src/polka/finish/FinishHost.test.tsx` |
  | `src/polka/finish/useFinish.ts` |
  | `src/polka/finish/useFinish.test.ts` |
  | `src/polka/finish/testing/finishTestApi.ts` |
  | `src/polka/finish/testing/finishTestApi.test.ts` |
  | `e2e/polka-finish-pdf.spec.ts` |
- Reuse: kit words and `makes`; print store and starts; `fixtures/printJob.ts`.
- Tests: unit per file; e2e P1–P10.
