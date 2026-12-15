## Implementation

- [ ] 1. `pdfModel.ts` + test: options ↔ layout, makes, steps, done rows, skipped row, failures.
- [ ] 2. `usePdfOptions.ts` + test: read and write the book's kept options at each change.
- [ ] 3. `PdfCard.tsx` + test; `useFinish.ts` trimmed; `FinishHost.tsx` mounts the card.
- [ ] 4. Door line for `PdfCardView` + `FINISH_MODULES` entry + pinned tests; e2e seam line.
- [ ] 5. `e2e/polka-finish-pdf.spec.ts`: Musts P1–P10.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Finish: open Options, pick `2 pages a side`, Save PDF; the card runs, lists the
   booklet file with its size; `Open PDF` opens a tab; reload, Finish: the booklet and the open row stay.
