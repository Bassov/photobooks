# demo-book-pdf

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-book-pdf
Status: done

## Scope

Owner (INBOX 2026-12-12): a print-ready PDF of the sample book `Thailand, summer 2026` (the kit's `sample/` module,
#1061) with its real photographs, made by the product's own PDF painter (`src/core/pdf/`), no second renderer.

- [ ] `scripts/sample-book-pdf.mjs`: the kit sample book as a core `Book` (55 spreads between a blank page 1 and a
      blank last page, so the kit's spreads face each other as printed; folios as the kit numbers them, master A
      outer, master B and the last spread without; captions, text frames, grounds, the cover), its photographs fetched
      at 3840 px and re-encoded as JPEG in Chromium, painted by `paintBookPdf` and `paintCoverPdf` with bleed and crop
      marks. Unit test runs the real painters on the built book.
- [ ] The PDF and three page renders handed to the Owner (`photobooks-orch/shared/out/`).
- **Browser check:** none (no app or kit change); the page renders are the look.
