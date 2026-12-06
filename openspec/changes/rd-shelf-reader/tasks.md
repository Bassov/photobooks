## Implementation

- [x] 1. `site/reader.ts` + `reader.css`: port of `shelf/reader.js` / `reader.css` (two commands), box rule, `ps-` classes (`e2e/kit-next-shelf-reader.spec.ts` RD09, RD12)
- [x] 2. `site/toast.ts` + `toast.css`: the message and its reader form (RD09)
- [x] 3. `site/reading.ts` + `Site/SiteMount.tsx`: the shelf's `onOpen` opens the reader; Shelf / Close the book / Esc close it; the end card's next book; `read` start (Open → reader test, RD07)
- [x] 4. Scenarios RD06, RD07, RD09, RD12 in `shelf/scenarios/site-lightbox/` (`kit-next-pages` green)
- [x] 5. `e2e/kit-next-shelf-reader.spec.ts`

## Manual test scenarios

1. `#/full/site-lightbox?scenario=All%20pages`: the grid of ten, `7–8` ringed; a click on `3–4` shows it; `G` toggles the grid.
2. `#/full/site-lightbox?scenario=End%20card`: `End of the book`, `Close the book`, the next book; clicking it opens that book.
3. `#/full/personal-site?scenario=8%20books`: `Open` opens Ruby in the reader; ← → turn; `Shelf` closes.
4. `#/full/site-lightbox?scenario=Phone`: one page, a tap on the right turns to page 8.
