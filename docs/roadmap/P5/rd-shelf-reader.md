# rd-shelf-reader

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-reader
Status: done

## Scope

Redesign program stage `rd-shelf`, item H4 (after H2 `rd-shelf-row`, #820): the reader of the personal site, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (`shelf/reader.js`, `shelf/reader.css`, the toast of `shelf/shelf.css`) and the Designer spec `rd-shelf` (§2 tree and its Designer decisions, §3/§4 the reader's parts, §5 scenario names, §6 RD06, RD07, RD09, RD12 without Play, §7 H4). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. Play and full screen (H8), zoom (H9), `PreviewBook` (H10), one book and a lost link (H5) are later items with clean slots here.

- [x] `shelf/site/reader.ts` + `reader.css`: port of `shelf/reader.js` and `reader.css` as accepted (two commands, `All pages` and `Copy link`), the strip, the grid, the end card with the next book; every number unchanged; `ps-` classes under `.pk-site`, the box rule (`@container pk-site`, root box, keys on the root)
- [x] `shelf/site/toast.ts` + css: the message (`Link copied`), the reader's form at the top of the box
- [x] `Site` mounts the reader beside the shelf: the shelf's `onOpen` opens it, `Shelf` / `Close the book` close it, the next book opens from the end card; `read` names the reader's starting state for scenarios (view, the grid, the message)
- [x] Scenarios RD06 `All pages`, RD07 `End card`, RD09 `Link copied`, RD12 `Phone` in `shelf/scenarios/site-lightbox/`
- [x] `e2e/kit-next-shelf-reader.spec.ts`
- **Browser check:** `/uikit/next/#/full/site-lightbox?scenario=All%20pages` at 1440 × 900: `Dublin, on foot` open in the dark room with `Shelf`, the title and `All pages`, `Copy link`; every spread in a grid, `7–8` ringed; a click on a cell shows that spread; `G` / Esc leave the grid; `End card` shows `End of the book`, `Close the book` and the next book; `Phone` shows one page at a time in a 390 × 844 box
- **Done when:** `e2e/kit-next-shelf-reader.spec.ts` green: RD06, RD07, RD09, RD12 (without Play) at ±0.5 px of measure.json `56-reader-tools`, `56e-reader-phone` and the `Link copied` toast of `58-shelf-states`; the open book's pages checked by paint; the reader opens from the shelf's `Open`; `kit-next-shelf-row`, `kit-next-shelf-book` and `kit-next-pages` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
