# rd-book-drop-places

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-drop-places
Status: done

## Scope

Redesign program stage `rd-book`, item B6 (Owner 2026-12-05): the places that take what the pointer carries, in the new kit only (`uikit/next/`). Design: the Studio hand-off `rd-book` 4.3 (`02g`, `33` row 1) and the Designer spec `rd-book` (§3 rows `DropWord`, `InsertLine`, `PageDrop`, the cover target; §4.3; §6 B6; §7 B6). Owner decisions D8 (no interface size), D9, D10 (D10.11: ordinary behaviour is decided here). A spread carried by its label row is B7. `pages/rd-book.ts` is not edited (DP04, DP05, DP07 turn built through its glob).

- [ ] `book/DropWord/` (`size`: `table` | `cell`): the yellow word, 600 12.5 / 1, padding 6 10, radius 8, `--shadow-contact`; in a cell 11 px, padding 5 7, radius 6
- [ ] `book/PageDrop/`: while tray photos are carried, every page with no frame of a spread that is not full shows a dashed outline (1.5 px ink 30 %, 3 % in from the page's edges); under the pointer 2 px `--yellow`, a wash of yellow 16 %, radius 3, `Add here`; none at rest. On the table and in the whole book's cells
- [ ] `book/InsertLine/`: in the whole book, between two spreads, before the first and after the last (never beside the cover or an endpaper's outer side), a line 3 px wide, radius 1.5, `--yellow`, ring 1 px ink 12 %, as tall as the paper, centred in the gap (7.5 px past a row's last cell, before a row's first), `New spread` on it; the cells beside it step 5 px aside in 240 ms on the spring; the hover row of the cells away while anything is carried
- [ ] The cover target in the whole book: 3 px `--yellow` 3 px away around the Cover cell's paper; the photo becomes the cover's
- [ ] Drops: on a white page the photos join the spread and it lays itself out again (toast `Added. The spread laid itself out again.` `Undo`); into the gap the photos make a new spread there (toast with `Undo`); a spread holds 6 photos at most: a full one shows no mark and a drop on it goes back with `A spread takes 6 photos at most. Drop it on a photo to swap the two.`
- [ ] Scenarios DP04 `Photo over a white page`, DP05 `Three photos carried`, DP07 `Full spread` as a file under `book/scenarios/drag-place-replace/`
- [ ] `e2e/kit-next-book-drop-places.spec.ts`
- **Browser check:** `/uikit/next/#/full/drag-place-replace?scenario=Photo%20over%20a%20white%20page` at 1440 × 900: pages 11–12 on the table, the left page white and lit yellow with `Add here` under the carried photo 38; a click lays the spread out again with two photos and shows the toast with `Undo`, which puts it back. `?scenario=Three%20photos%20carried`: the whole book, the yellow line between 13–14 and 15–16 with `New spread`, the two cells 5 px aside; a click adds pages 15–16 with the three photos. `?scenario=Full%20spread`: a spread of six photos in the whole book, no mark under the photo; a click sends it back and shows the six-photo toast
- **Done when:** `e2e/kit-next-book-drop-places.spec.ts` green: every §6 B6 check line (≤ 0.5 px, colours exact, timings as written), dashed pages only while carrying (paint check: none at rest), the line 3 × 100 at x 1144.5 between the cells at 871 and 1155; `e2e/kit-next-book-carry.spec.ts` and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
