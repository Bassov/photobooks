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

Results (kit-only change: `pnpm agent manual-qa` drives the product editor, not the kit; the walk is the e2e run of
the same steps in a real browser, plus `pnpm uikit:qa:quick` 63/63):

- OK 1: `kit-next-shelf-reader.spec.ts` RD06 (ten cells, `7–8` ringed and focused, cell `3–4` opens `3–4 / 16`, `G` toggles).
- OK 2: RD07 (end card on the right page at ±0.5 px, `Close the book` 42 tall, the next book opens at `Title`, the shelf's label follows).
- OK 3: Open → reader at `Title`, → turns to `1–2`, the shelf hears no key, `Shelf` and Esc close.
- OK 4: RD12 (`is-narrow`, `7 / 16`, a click on the right gives `8 / 16`).
- ui-review: no blocking findings. Tokens `--r-ctl`, `--on-ink`, `--font-ui` / `--font-book` / `--font-mono`, `--ease-*`, `--t-*`; the room's rgba values are the accepted demo's own. Focus: `:focus-visible` rings on the reader's buttons; the reader takes focus on reveal, and so does a closed grid. Labels: `aria-label` on the commands, the tabs and the next book; the counter has `aria-live`, the message `role=status`. `prefers-reduced-motion` is kept. Empty state: N/A (H5). The grid scrolls only inside `.ps-rd-grid`.
