# polka-cover-pdf

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-cover-pdf
Status: done

## Scope

`[feature]` P35p of `rd-prod-w5` (spec §2 R2 and R4, §4 P35p, §10), after P35a (#1153). Core print only: the
product's cover screen (P35b) is not built yet, so "the screen's rects" are `coverDesign.ts`'s boxes (the one
source both read). Touches only `src/core/pdf/paintCoverPdf.ts`, a new helper `src/core/pdf/coverDesignPdf.ts`,
their tests and `e2e/polka-cover-pdf.spec.ts`. D8 override: no interface size. D9: a design never changes the
title's face.

- [x] With `cover.style.design` the front is painted from `coverFront` (photo box, white bands, title lines at
      the design's size, weight, tracking and case, ink by `titleInk` over `coverTone`), the spine by
      `fitSpine`; wrap, cover bleed and fold marks stay as they are.
- [x] F1 each of the four designs: the title, photo and band boxes in the PDF equal `coverFront`'s within 0.5 mm
      of the board.
- [x] F2 a dark and a light colour: the title's ink equals the screen's (`titleInk`).
- [x] F3 a spine text longer than the spine is held inside its length (`fitSpine`).
- [x] F4 a book with no `design`: the PDF equals main's (byte pin; the old tests unedited).
- **Browser check:** `e2e/polka-cover-pdf.spec.ts` exports a `band` cover from the painter fixture and opens the
  PDF with the design's band, photo and title.

## Done when

- F1–F4 as unit tests; the e2e exports a PDF of one designed cover and checks it opens with the design's boxes.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; the existing pdf tests unedited and green.
