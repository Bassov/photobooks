# rd-design-photos

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-photos
Status: done

## Scope

Redesign program stage `rd-design`, item D18 (after D10; rd-frame's R5 `Tray`, rd-book's B9 Replace through the tray):
photos in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7 _An empty frame_,
4.8 _Photos in Design_ (`05e`, `39`) and the Designer spec `rd-design` (4.0, 4.8; 5 `photos-in-design` PD01–PD05; 6
D18; 7 D18). Owner decisions D8 (no interface size), D9, D10.11. Not here: `Fill empty frames` acting, layouts by key
(D19), the cover and the narrow window (D21).

- [ ] Design's tray is the one line (`Show photos`) or, shown, rd-frame's tray ending with `Hide photos` and the
      chevron down (114 × 28 at x 1310, 16 px after the folder button); the tray runs 40 ↔ 98 in 240 ms (at once under
      reduced motion), the table 804 ↔ 746; the choice is kept for the scenario in the kit's session
- [ ] An empty frame selected shows its inspector (`Empty frame`, `Page 8`, `Place photo…`); `Place photo…` and the
      frame menu's `Place photo…` / `Replace photo…` show the photos and start rd-book's picking (status line
      `Click a photo in the tray for this frame. Esc leaves it empty` / `Esc keeps this one`): a click on a tile puts
      that photo in the frame and ends it, Esc ends it; photos hidden before hide again
- [ ] A placed photo's tile: its tooltip names its place (`On pages 7–8`, `On page 8`; placed twice: the first place);
      a click shows that spread with the frame selected
- [ ] Scenarios PD01–PD05 (`photos-in-design/01-photos.ts`) on the `photos-in-design` page with PD10; the index and
      pager counts stay
- **Browser check:** `/uikit/next/#/full/photos-in-design?scenario=Photos%20shown` at 1440 × 900: the tray 98 tall with
  `Hide photos` at its end, the empty frame selected with its inspector; `Place photo…`, then a click on an unplaced
  tile fills the frame; a click on the tile of photo 05 shows pages 5–6 with its frame selected.
- **Done when:** new `e2e/kit-next-design-photos.spec.ts` green at 1440 × 900 for PD01–PD05 and the D18 check line
  (≤ 0.5 px; the tray's shown / hidden state checked by paint once); `e2e/kit-next-index.spec.ts`,
  `e2e/kit-next-pages.spec.ts`, the existing `e2e/kit-next-design-*.spec.ts` and the frame / book specs that cover
  `Tray` / `PhotoTile` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
