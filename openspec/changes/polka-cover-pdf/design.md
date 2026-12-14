## Decisions

1. Pure helper `coverDesignPdf.ts` (`designedCover`): `coverFront`'s board fractions → sheet mm. Photo and band edges on the board's top, bottom or outer edge grow over wrap + bleed (the spine edge stays on the fold), so `photo` paints today's photo box. `type` embeds no photo; bands fill `COVER_WHITE`.
2. Title: the book's family and oblique (D9) at the design's size × trimW, weight, line height, tracking (`Tc`), case and alignment. It is balanced inside `box.w` for wrapping designs, `setTitle`'s lines for `type`, one line for `band`. Ink `titleInk(design, backFill, photo ? 'white' : none)`.
3. Spine: `fitSpine` in the kit's px (848 per closed cover width), ink `stampOn(backFill)`.
4. No `design`: the same code path and operators as main (bytes pinned).
5. Security: the text and fonts go through the existing `loadPdfFonts` embed; no new blob, URL or worker; the work stays in the PDF worker.

## Touch-set & Test Plan

- Files: `src/core/pdf/paintCoverPdf.ts`, `src/core/pdf/coverDesignPdf.ts`, `src/core/pdf/coverDesignPdf.test.ts`, `src/core/pdf/coverDesignPdf.pbt.test.ts`, `src/core/pdf/paintCoverPdf.design.test.ts`, `e2e/polka-cover-pdf.spec.ts`, `docs/roadmap/P5/polka-cover-pdf.md`, `openspec/changes/polka-cover-pdf/specs/print-dialog/spec.md`.
- Reuse: `coverFront`, `titleInk`, `fitSpine`, `coverPhotoRect`; e2e `printJob` fixture (unedited), `dispatchBookOpForTests`.
- Unit: roadmap F1–F4 on the content stream (`re`, `Tm`, `Tf`, `rg`), F4 as a SHA-256 pin. e2e: a `band` cover exported and opened with its boxes.
