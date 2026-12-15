# polka-finish-pdf

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-pdf
Status: done

## Scope

P40 of `rd-prod-w6` (spec §6 P40: the Kit → Product table and Musts P1–P11). Lane `finish-ui`, after P39b
`polka-finish-show` (#1237); P42a `polka-finish-runs` (`finishRuns.ts`, `pdfOptions.ts`) merged. UI ref: kit page
`pdf-export`, rows PE06–PE15. D8 override: no interface size, so P11 (150 %) is not applicable. D9: missing
Cyrillic of the kit faces is not raised. Lane files: `src/polka/finish/{pdfModel,usePdfOptions}.ts`,
`src/polka/finish/PdfCard.tsx` (+ unit tests), `src/polka/finish/{FinishHost.tsx,useFinish.ts}`,
`src/polka/finish/testing/finishTestApi.ts` (the run's e2e seam), the `PdfCardView` door line in
`src/polka/kitFinish.ts` with its `FINISH_MODULES` entry in `scripts/check-polka-tree.mjs` (+ the test that pins
the list), `e2e/polka-finish-pdf.spec.ts`. Off limits: `src/polka/editor/**`, `src/polka/cover/**`,
`src/polka/settings/**`, other `src/polka/kit*.ts` doors, other blocks of `check-polka-tree.mjs`, `uikit/**`,
`src/core/**`, `src/editor/**` (called, not edited), `src/shelf/**`, `src/site/**`, `shows.ts`, `reveal.ts`.

- [ ] `finish/pdfModel.ts` (pure): the run, the options and the book → `PdfCardView`'s props: `Booklet` ↔
      `single | 2up | 4up`; the bleed words `bleedOn(<mm>, <shop>)`; `makes` with `printCounts` and the cover
      sheet from `coverGeometry` in cm, one decimal; the steps (`Page n of m`, `Cover`, `Sheet k of s`,
      `Saving the files` / `Saving the file`) and the store's percent; done rows with the product's file names and
      sizes as the kit prints them (`49.9 MB`); the skipped row (`pages …`, `cover`); the three failures
      (`cannotWrite(<library>)`, `full`, `other`).
- [ ] `finish/usePdfOptions.ts`: reads P42a's `pdfOptions` for the book and writes it at each change, `open`
      included (kept across sheet close and reload; per book).
- [ ] `finish/PdfCard.tsx`: the kit's `PdfCardView` wired to `startPrint(marks, layout)`,
      `retryPrint(marks, layout)` and `openPrintedPdf`; `FinishHost.tsx` mounts it in place of the off `Save PDF`.
- [ ] Door: `PdfCardView` through `src/polka/kitFinish.ts` (one `export *` line, one `FINISH_MODULES` entry).
- Scope note (not Owner-approved; per the brief's "kit gap goes in the PR body"): the door line is held back. `Cards/PdfCardView.tsx` and `Cards/shared.tsx` fail
  the app's `exactOptionalPropertyTypes` (`isDisabled: true | undefined`) and `uikit/**` is read only here, so
  `PdfCard.tsx` draws the card as `PdfCardView` does from the door's closed parts; the two lines wait for the kit
  fix (PR body).
- [ ] `e2e/polka-finish-pdf.spec.ts`: Musts P1–P10 (P1 body heights 106.13 one line / 124.25 two lines ±0.5 px;
      P4 `aria-valuetext` `Page 14 of 26, 46 %`; P6/P7 a real run, files in `exports/`; P8 skipped photos forced;
      P9 each failure and `Try again` with the same snapshot; P10 an edit during the run keeps the page count).
- **Browser check:** `?ui=polka&testLibrary`, Finish: open Options, pick a booklet, Save PDF; the card runs, then
  lists the file with its size and `Open PDF` opens it in a tab; reload and the booklet and the open row stay.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; P1–P10 pass; unit tests for
  `pdfModel.ts` and `usePdfOptions.ts`.
- The PR body lists each row of the §6 table and each Must with how it is met.
