## Proposal

Roadmap: `docs/roadmap/P5/rd-shelf-reader.md` (scope / Done when / Browser). UI ref: `uikit#/feature/site-lightbox`.

### Scope out

- Play, Full screen and the 1180 px rule (H8), zoom (H9), `PreviewBook` and `form="preview"` (H10), one book and a lost link (H5).
- The 3D book's flight from the hand into the reader's spread (the shelf's object; `shelf.ts` is H3's lane).

### Delta / Risk

- e2e locks: happy (RD09 bar, book, strip, counter, message at ±0.5 px of measure.json; pages painted), interact (grid cell, `G`, next book, Open / Shelf / Esc from the shelf, a tap turns a phone page), phone (RD12). Empty: N/A (H5). No page scroll; the grid scrolls only inside `.ps-rd-grid`.
- Security: Copy link writes the kit page's own address to the clipboard; nothing is read back.
