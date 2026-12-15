## Implementation

- [ ] 1. `pdfModel.ts` + test: options ↔ layout, makes, steps, done rows, skipped row, failures.
- [ ] 2. `usePdfOptions.ts` + test: read and write the book's kept options at each change.
- [ ] 3. `PdfCard.tsx` + test; `useFinish.ts` trimmed; `FinishHost.tsx` mounts the card.
- [ ] 4. E2e seam line. Door line for `PdfCardView` held back: the view fails the app's
      `exactOptionalPropertyTypes` and `uikit/**` is read only (kit gap, PR body).
- [ ] 5. `e2e/polka-finish-pdf.spec.ts`: Musts P1–P10.

## Manual test scenarios

1. `?ui=polka&testLibrary`, Finish: open Options, pick `2 pages a side`, Save PDF; the card runs, lists the
   booklet file with its size; `Open PDF` opens a tab; reload, Finish: the booklet and the open row stay.

- problem (harness): `pnpm agent manual-qa` stopped at the welcome screen; the header intercepts the
  `start-session` click (known harness issue), so the editor was not reached. Scenario covered by
  `e2e/polka-finish-pdf.spec.ts` P3 (kept across close, reload, per book) and P7 (booklet run, one file, Open PDF):
  10/10 pass locally.
