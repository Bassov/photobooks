# rd-shelf-map

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-map
Status: done

## Scope

Redesign program stage `rd-shelf`, item H7 (after H6 `rd-shelf-long-row`, #842, and H3 `rd-shelf-phone`, #835): the shelf's map, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-shelf` (§2 the `ps-` class rule and the box rule, §3 the map's parts, §4.2 the upright tablet rule, §4.3 the map with its Designer decisions, keys and ARIA, §5 SH06, SH07, SH08, SH11, SH14, §6 their check lines, §7 H7), the numbers of its `out/measure.json` and `out/limit.json`, and the Studio hand-off `rd-shelf` 4.2 with `editor/full/screens/_shelf.js` `shelfMap` and `shelf-kit.css`. Owner decisions D8 (no interface size), D9 (no Cyrillic work, no walkthrough) and D10 (D10.10, D10.11 ordinary behaviour decided here).

- [x] `shelf/site/map.ts` + css: the wide map in H6's slot under the count (ticks in the book's colour, 3 wide and 1 apart, 18 and 14 tall, the frame over the books whole in the box, years, the name on the pointer's tick kept inside the map's ends, the hand's tick 4 higher, the pointer's 2); a click brings a book to hand, a drag moves the row and keeps the hand; one stop before the row, `role="slider"` with its values, ← → Home End Page Up / Down and Enter, the ring on the frame
- [x] The phone map: 299 × 16 for 100 books in a band of 36 under the strip, ticks 2 wide, 12 and 9 tall, the hand's tick 3 higher, no years and no name; a touch run along the band brings the book under it to hand with the strip's own swap
- [x] The upright tablet rule (720 ≤ W < 1000, H > 1.15 W): the pile up to 8 books, from 9 the phone's strip with its map
- [x] Scenarios SH08 `100 books, along the row`, SH11 `Phone, 100 books`, SH14 `Tablet upright, 100 books`; the map in SH06 and SH07; their `built` lines in `pages/rd-shelf.ts`
- [x] `e2e/kit-next-shelf-map.spec.ts`
- **Browser check:** `/uikit/next/#/full/personal-site?scenario=100%20books` at 1440 × 900: the map stands under the count, its frame over the books in sight; the pointer on a tick lifts it and names the book; a click brings that book to hand, dragging the frame carries the row; Tab to the map and → brings the next book to hand
- **Done when:** `e2e/kit-next-shelf-map.spec.ts` green: SH07's map 399 × 22 at 1013, 53.8 with 100 ticks of heights {14, 18}, frame 61 × 28 at 1010, 50.8, years 2026, 2020, 2015, 2010; SH06's 30 ticks, 119 wide; SH08 (frame 53 × 28 at 1126, name 115 × 29 at 1245, 84.8, the tick under the pointer 2 px higher, the place from 372; the last tick's name ending at 1412); SH11 (map 299 × 16 at 45.5, 767, band 36, frame 29 × 22; a touch run over the map changes the label's title); SH14 at 768 × 1024 (strip and map), the tablet's pile with 8 books and its strip with 9; a click on tick 40 and a drag of the frame; keys on the map move the book in hand; ARIA role and values; a paint check (clipped screenshot pixels) that the map is drawn under the row; numbers of §6 / measure.json, settled first, tolerances not loosened; `kit-next-shelf-*` and `kit-next-pages` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
