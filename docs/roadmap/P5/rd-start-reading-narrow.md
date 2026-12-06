# rd-start-reading-narrow

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-reading-narrow
Status: done

## Scope

Redesign program stage `rd-start`, item S8 (Owner 2026-12-05): the Reading state of Start with books, the screen's scroll, the grid and heading rules of a narrower window and the wide cover; kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-start` (2 tree, 3 rows `BookPlace`, `BooksHead`, `BookGrid`, `BookTile`, 4.2 "Reading the folder", 4.3, 5 B13, B15, B16, B17, 6 S8, 7 S8), the rd-foundation spec 3 (`Skeleton`; the off field, chip and yellow button), the Studio hand-off `rd-start` 4.2 and `kit.css` 1032–1036, the Designer's `mockup.mjs` rules. Owner decisions D8 (no interface size), D9, D10 (D10.5, D10.11).

- [ ] `uikit/next/src/start/BookPlace/`: `ui/Skeleton` block 160 tall at the book's width (`max-width: 100%`), `--table`, `--r-paper`; lines 9 tall, radius 3, 116 and 148 wide, 16 and 37 px under the block; `aria-hidden`
- [ ] Reading: the search, the sort and `New book…` disabled (the foundation's off field, chip and `--yellow-off`); a place per book of the listing with its width, at most two rows; the grid `aria-busy="true"`; after 2.4 s (none with `&still=1`) the books fade in together over `--t-move`; the folder's name stays live
- [ ] The part under the bar scrolls as a whole (thin scroll bar, ink 20 %), the bar stays, 48 px under the last row; no sideways scroll from 360
- [ ] `@container start` rules: under 1200 side padding 32 and the drop sentence hidden; under 720 side padding 20, grid gaps 16 / 36, the heading in two lines 14 apart (`New book…` at the right of `Your books`, the search taking the rest beside the sort), 28 under it
- [ ] Scenarios `start/scenarios/recents-home/13-reading.tsx` B13 `Reading`, `15-many-books.tsx` B15 `Many books` (23: the nine, then with `2`, `3` after the title), `16-1024-wide.tsx` B16 (root 1024 × 768), `17-600-wide.tsx` B17 (root 600 × 800)
- [ ] `e2e/kit-next-start-reading-narrow.spec.ts`; the `recents-home` scenario list / count pin in `e2e/kit-next-start-books.spec.ts`
- **Browser check:** `/uikit/next/#/full/recents-home?scenario=Reading` at 1440 × 900: the off controls and nine places, then the books fade in; `?scenario=Many%20books` scrolls under the bar; `?scenario=600%20wide` shows two columns and the two-line heading
- **Done when:** `e2e/kit-next-start-reading-narrow.spec.ts` green (off controls' colours; places' widths, 160 tall, lines 116 and 148, 16 and 37 under, ≤ 0.5 px; `aria-busy`; the fade over 240 ms, sampled; the Reading state checked by paint; B15 scrolls, the bar stays, 48 px under the last row; B16, B17 and 1280: columns and the heading boxes of 4.3; a wide cover inside its column; no sideways scroll at 360); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
