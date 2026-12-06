# rd-shelf-row

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-row
Status: done

## Scope

Redesign program stage `rd-shelf`, item H2 (after H1 `rd-shelf-book`, #810): the shelf row of the personal site in its wide form, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-shelf` (`shelf/app.js`, `shelf/shelf.css`, `shelf/index.html`) and the Designer spec `rd-shelf` (§2 tree and its Designer decisions, §3/§4 the shelf, §5 scenario names, §6 SH01, SH03–SH05, SH15, SH16, SH20, SH21, §7 H2). Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10. Strip, pile and a phone (H3), the reader (H4), the long row and `site/row.ts` (H6), the map (H7), Play and full screen (H8), zoom (H9) and `PreviewBook` (H10) are later items with clean slots here.

- [x] `shelf/site/shelf.ts` + `shelf.css`: port of `shelf/app.js` row form (layout, choosing a book, hit areas, wave, thumb-through, keyboard ring, label, wash, credits sheet, arrival) and `shelf.css`, every number unchanged; `ps-` classes under `.pk-site`, the box rule (`@container pk-site`, `absolute`, root size, keys on the root)
- [x] `shelf/Site/Site.tsx`: `{ books, owner, form, start?, hold? }` mounts the shelf under the `pk-site` root and tears it down; `start.link` names the book in hand, `start.credits` opens the sheet, `hold: "loading"` keeps the paper only
- [x] Scenarios SH01 `8 books`, SH03–SH05 `3 books`, `6 books`, `12 books`, SH15 `Keyboard`, SH16 `Link to a book`, SH20 `Before the shelf is whole`, SH21 `Photo credits` in `shelf/scenarios/personal-site/`; their `built` flags true in `pages/rd-shelf.ts`
- [x] `e2e/kit-next-shelf-row.spec.ts`
- **Browser check:** `/uikit/next/#/full/personal-site?scenario=8%20books` at 1440 × 900: eight books stand in one row, Ruby faces you in hand with its label `Ruby` and `Open` under it, header `Nora Vale` and `8 books 2019–2026`, footer `Made with Polka`, `Photo credits` and `Make your own`; a move over Ruby opens it a little and thumbs through; a click on a spine brings that book to hand
- **Done when:** `e2e/kit-next-shelf-row.spec.ts` green: SH01 header, count, label, `Open`, footer and Ruby's box at ±0.5 px of measure.json `demo-1440`; SH03–SH05 every book inside the box, no map; SH15 the ring on the third spine; SH16 the linked book in hand; SH20 paper only; SH21 the sheet open; the books on the shelf checked by paint; no class outside `.pk-site`; `kit-next-index.spec.ts` not edited; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
