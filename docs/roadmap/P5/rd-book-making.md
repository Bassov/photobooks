# rd-book-making

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-making
Status: done

## Scope

Redesign program stage `rd-book`, item B17 (Owner 2026-12-05): the book made from its folder, reading and sorting, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` 4.1 (`02e`) and the Designer spec `rd-book` (§3 row `Making`; §4.0 `Skip`'s place; §4.1; §5 `book-making` 01–02; §6 B17; §7 B17). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). `pages/rd-book.ts` is not edited (BM01, BM02 come in through its glob). The flight into the book, the tray's placed count and reduced motion are B18 `rd-book-making-fly`.

- [ ] `book/demo/making.ts`: the making's timeline (reading one photo at a time, sorting into date order, the finished book; B18's flight goes between the two last), the contact sheet's grid (the largest cells that fit the table less 64 × 56, 1.42 to 1, at most 230 wide), a photo's box in its cell (7 % free, 5 px at least), the landing (420 ms on the spring, from 46 px above, turned up to 6°, 1.22, fading in over the first 35 %) and the sort (460 ms each, at most 9 ms apart); `?hold=1` read from the address
- [ ] `book/Making/` (`Making.tsx`, `Making.css`): the contact sheet on the table, its photos landing and changing places; `MakingDemo.tsx`: rd-frame's frame with the bar in its making state, the tray's reading row, the status line `Sorted by date taken` while sorting, then the whole book, the bar awake and rd-frame's toast `38 photos from 2026-02 Oahu`. A scenario opens on its still, holds it 1.2 s and plays on; `?hold=1` keeps the still; `Skip`, any key or a click ends it at once
- [ ] `TopBar`: `Skip` (a standalone command, 34 tall, as Preview) the first thing of the right side while the book is made, 6 px before Undo; the bar's making state can be driven by its demo (it wakes when the making ends)
- [ ] Scenarios BM01 `Reading` (23 of 38 read) and BM02 `Sorting` (each photo half-way to its new cell) under `book/scenarios/book-making/`
- [ ] `e2e/kit-next-book-making.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-making?scenario=Reading` at 1440 × 900: 23 photos on the table in a contact sheet of 8 columns, `Skip` before Undo, the switch, Undo, Redo, Preview and Finish off, the tray's `Reading photos` row; the rest land one by one from above, then they change places into date order with `Sorted by date taken`, then the whole book, the bar awake and the toast. `Skip` (or a key) shows the whole book at once
- **Done when:** `e2e/kit-next-book-making.spec.ts` green: `Skip` 59 × 34 at x 1071; five bar controls off; contact sheet 8 columns of 172 × 121 for 38 (≤ 0.5 px); landing 420 ms from 46 px above (sampled per animation frame); sort ≤ 460 ms each; `?hold=1` holds; Skip, a key and a click end it; one paint check that the contact sheet shows; existing `e2e/kit-next-book-*.spec.ts` and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
