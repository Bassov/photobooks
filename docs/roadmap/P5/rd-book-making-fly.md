# rd-book-making-fly

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-making-fly
Status: done

## Scope

Redesign program stage `rd-book`, item B18 (after B17 `rd-book-making`, Owner 2026-12-05): the making's flight into the book, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.1 (`02f`) and the Designer spec `rd-book` (§4.1; §5 `book-making` 03–04; §6 B18; §7 B18). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). `pages/rd-book.ts`, `BookDemo`, `Flatplan`, `FlatplanCell`, `SpreadPaper` and `ui/PhotoTile` are not edited: the whole book is drawn under Making's own sheet and its cells and frames are moved from there.

- [ ] `book/demo/making.ts`: the phase `fly` between `sort` and `book`; the cells' order (front endpaper, spreads, back endpaper, back cover, the cover last) and step `clamp(50, 1500 / cells, 120)` ms (17 cells: 88); a cell's 380 ms fade-in from 0.94; the flight plan (a photo leaves 90 ms after its cell starts, 45 ms after the photo before it on the spread, flies 520 ms); the unused photos to the tray after the last cell, 480 ms; the whole `cells × step + 620` ms (2.1 s); reduced motion: a 240 ms cross-fade
- [ ] `book/Making/`: the whole book under the sheet while the photos fly; each photo flies to its frame on `--shadow-lifted`, its frame waiting as ink at 7 %; the unused photos fly to their tray tiles; under reduced motion (the system's, or the scenario's) nothing flies and nothing changes its transform: the sheet cross-fades to the whole book in 240 ms. The status line says `Laying out 26 pages`
- [ ] `frame/Tray/`: while the book is laid out the count runs with the photos (`5 of 38 placed`); a placed tile stands at 22 % until its photo lands, then at 70 % with the tick; the unused photos' tiles are places of the table's colour until their photos come
- [ ] Scenarios BM03 `Into the book` (the still 900 ms into the flight) and BM04 `Reduced motion` under `book/scenarios/book-making/`
- [ ] `e2e/kit-next-book-making-fly.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-making?scenario=Into%20the%20book` at 1440 × 900: the whole book coming in cell by cell under the contact sheet, photos in flight, waiting frames, the tray counting; after 1.2 s it plays on to the finished book and the toast. `Reduced motion`: the sheet fades into the whole book, nothing moves
- **Done when:** `e2e/kit-next-book-making-fly.spec.ts` green: the cells' order and 88 ms step for 17 cells, 380 ms from 0.94; flight 520 ms on `--shadow-lifted` ending on its frame (≤ 0.5 px); waiting frame ink 7 %; the tray's count runs, tiles 22 % → 70 % with the tick; unused photos fly to the tray 480 ms after the last cell; total ≈ 2.1 s (2116 ms ± 50); reduced motion: no transform changes, a 240 ms fade; `?hold=1` holds BM03 and BM04; one paint check that the cells fill; `kit-next-book-making.spec.ts` and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
