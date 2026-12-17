# polka-site-reader

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-reader
Status: done

## Scope

P48a of `rd-prod-w8` (spec §7 P48a: the Kit → Product table and Musts R1–R9; §5/§6 for what is mounted and how the
shelf is checked; §10 lanes). After P47a (#1262) and P46b (#1203). UI ref: kit page `site-lightbox`
(`/uikit/#/full/site-lightbox?scenario=<name>&still=1`). D8 (no interface size), D9 (never raise missing Cyrillic),
D10.10. Files: `src/shelf/slots/reader.ts` (the stand-in replaced), new `src/shelf/reader/{openBook,bookData}.ts`
(+ unit tests beside), new `e2e/polka-site-reader.spec.ts`. Off limits: `uikit/**` (read only; a kit gap goes in the
PR body), `src/shelf/slots/{head,address}.ts`, `src/shelf/reader/address.ts`, `src/site/**`, `src/shelf/site.css`,
`shelf.html`, `vite.config.ts`, `src/polka/**`, `src/editor/**`, `src/core/**`, `src/render/**`,
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, old site specs.

- [x] Opening: Enter or a press on the book in hand asks `book.json` (`fetchBook`'s address rule); the book stays in
      hand until the first pages are decoded, then the kit's opening; a `book.json` that fails: the book stays closed
      in hand and the site's toast says `This book did not open` (today's `SiteApp` has no sentence: it navigates).
- [x] RD01/RD11 the bar (words at 1440, icons under 1180); RD02/RD13 Play (the kit's dwell and stop rules).
- [x] RD05/RD14 zoom 1 to 3, × 1.5 a step; at zoom the face is asked at 3840 → `site-large`.
- [x] RD06 All pages: one cell per view, faces at the thumb size → `site-thumb`.
- [x] RD07/RD08 the end card: the next book on the shelf (its data asked as the card comes); one book: the kit's card.
- [x] RD15 a file that fails: the engine's empty frame, no message; RD17 pictures on their way hold their colour.
- [x] RD16 a designed spread (turned frame, frame style, Lora text) comes through the face (R3).
- [x] RD12 phone cards: a page with nothing on it is not a card (D40); on a wide window every spread is a view.
- [x] No `Photo credits`; the title card's author is `site.author`, absent → no line.
- [x] SH15's Enter-opens case (left by P47a).
- [x] Kit seam (unavoidable, the one `uikit/` line): the kit's `mountReading` passes no page face to its reader, so
      the product's pages (R3, RD16, R8) cannot reach it; `ReadingOptions.face` is added to
      `uikit/src/shelf/site/reading.ts` (+ its test), no kit pixel moves. Named in the PR body.
- **Browser check:** `/shelf.html?books=8` at 1440 × 900: Enter on the book in hand opens it at its title, → turns,
  `G` shows All pages, Esc closes; beside `/uikit/#/full/site-lightbox?scenario=…&still=1`.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; unit tests for `openBook` / `bookData`.
- R1 RD01: the bar, the book's box, the page label within 0.5 px of the kit's; R2 a turn by →, by a press on a page,
  by a swipe (phone): the label follows; R3 RD02 Play turns at the kit's interval, a key or press stops it; R4 RD05
  - − and the wheel, the face's `<img>` asks the 3200 file after the first step; R5 RD06 `G` opens, Enter on a cell
    goes there, a 120-page book's first cells within 500 ms (a target); R6 RD07 → the next book opens at its title,
    RD08 with `?books=1`; R7 RD15 through a route that fails one asset; R8 F2: a Lora text frame and a 12° frame equal
    the same page in `site.html`'s old slide within the fade; R9 RD12–RD14 at 390 × 844 — all in
    `e2e/polka-site-reader.spec.ts`.
- The PR body lists each table row and each Must with how it is met (or why not built here).
