# demo-photo-kept

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-photo-kept
Status: done

## Scope

- [ ] In the new kit's `#/demo` what a photo was given in Design (its whole `Crop`: pan / focus, zoom, Straighten, turn, flips, Adjust; Designer Spec demo-behaviour 4, B6) leaves Design with `DesignLeft` / `left()`, is kept on the spread's made frame (`PaperLayer.crop`, written by `madeSpreadOf`, read back by `designSpreadOf` so Design opened again keeps it) and is drawn by the whole book's cell (`Flatplan`, and the carried spread) and Arrange's spread (`ArrangeStart.crops` from `cropsOf`) through `SpreadPaper`'s existing `crops`. Preview (the site engine, focus only) is left out. Unit test for the carry: `uikit/next/src/demo/photoKept.test.ts`.
- **Browser check:** `e2e/kit-next-demo-fix-photo-kept.spec.ts` at 1440×900: Straighten 10° and a pan in Design, `‹ Whole book`: the cell of pages 7–8, Design opened again from it and Arrange's spread paint the hero's photo as Design did (clipped screenshot grids), unlike the photo as placed.
