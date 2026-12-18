# design-r112-design-single-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r112-design-single-page
Status: done

## Scope

- [x] **M326:** in Design on a single page (page 1 or the last page) the frame, its line and its handles stand on one box and the paper is the page alone: the page is its own half of the spread's place, on its side (the last page left, page 1 right; at 1440 × 900 the last page is 486.1 × 689.73 at 83.78, 76, page 1 at 569.88, 76). Camera, Fit and the zoom number stay the spread's.
- [x] The kit `Layers`, its frames, handles, grid, guides and the pointer's px ↔ mm (press, marquee, carry, size, draw, text) go by the page's box (`src/polka/editor/design/DesignHost.tsx` and the helpers it uses for the page box).
- [x] The paper's name reads `Page 12` on a single page (`uikit/src/design/DesignSurface/Layers.tsx`, the one name line); a pair keeps `Pages 2–3`.
- [x] e2e: the last page and page 1 in Design at 1440 × 900 — paper box ±1 px, frame box == handles box ≤0.5 px, a press 20 px inside the frame's left edge picks it, a press on the page's empty side does not, a carry of 60, 30 px moves the frame 60, 30 px.
- **Done when:** M326 holds in e2e for page 1 and the last page (numbers above ±1 px); the M322 open-spread numbers (972.2 × 689.73 at 83.78, 76) unchanged; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** A5 portrait book at 1440 × 900, Design on the last page and on page 1: the page alone on its side, a picked photo's handles on its frame, a drag carries the frame with the pointer.
- **Hard nos:** no edit to `design/photo/**`, `cover/**`, `tray/**`, `spread/**`, `src/render/**`, `layouts/useLayoutsBar.tsx`, `src/editor/installLayoutCycleKeys*`, `src/editor/photoBoxPaint.ts`; in `uikit/` only the `Layers.tsx` name line.
- **Source:** Designer parity rd-prod-w6 p4 (Round 112).

## Done note

- `DesignHost` gives the kit `Layers` the page's box in a `po-design-page` holder on its side of the pair box; `TableArea` keeps the pair box (camera, Fit, zoom). `Paper` `alone` draws the page at its own width. The paper's rect is the page, so press / marquee / move / size / draw / text px ↔ mm need no edit. Guides are fractions of the spread's own box. Rulers stay the pair's (kit `Rulers` has no origin offset; `uikit/` limited to the name line).
- finalize self-check `evidence` fails only on `tasks.md` in change dirs left on `origin/main` (design-r3-book-cover, fix-flaky-node-tests, library-json-schema), not this item.
