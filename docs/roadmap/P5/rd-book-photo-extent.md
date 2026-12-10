# rd-book-photo-extent

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-photo-extent
Status: done

## Scope

Redesign program stage `rd-design`, item B25 (Owner Q-41: D31 → D32 → B25): a photo selected in Arrange gets the
same treatment as Design's Crop, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design-3` and
the Designer spec `rd-design-3` (§3.1, §3.3 Arrange part, §3.4 Arrange part, §3.5, §4 checks 4 and 5 (Arrange part),
§5 B25), built on D31's / D32's `extentOf`, `sized`, `PhotoExtent` and `ExtentCorners`. Owner decisions D8, D9,
D10.11. Not here: Design's Crop (stays as D32 left it), prod.

- [ ] While a photo is selected in Arrange (`PhotoInFrame`) and its file is there, `PhotoExtent` stands in the
      paper's box under the ring (z-index 1) and reaches over the table past the paper; a missing file shows no
      layer
- [ ] A press box of the extent under the ring takes the ring's press (moves the photo; its click does not select a
      neighbour under the pale part); a press outside the extent lets go as today
- [ ] Four corners (z-index 3) size the photo by `sized`; `PhotoBar` shows `Math.round(crop.zoom)` live during the
      drag; one corner drag is one Undo step (`onMoved(from)` at release)
- [ ] The status line reads `The photo moves inside its frame. Drag a corner to size it` in Arrange during a move
      and during a corner drag
- **Browser check:** `/uikit/next/#/full/crop-in-frame?scenario=Photo%20moved` at 1440 × 900: the pale photo shows
  past the hero frame over the paper and the table above it, with a 1 px ink line and four round corners; dragging a
  corner sizes the photo and the bar's Zoom follows in whole per cents; Ctrl Z takes the drag back in one step.
- **Done when:** `e2e/kit-next-book-arrange-photo.spec.ts` green at 1440 × 900 for spec §4 check 4 (CR02
  `.pk-extent-photo` 628.72 × 419.28 at (192.62, 88.49), a table pixel at (400, 110) shows it, corner drag + one
  Undo step, a click on the pale part keeps the hero selected, a click at (1000, 300) lets go) and check 5 (Arrange,
  `#/demo`), ≤ 0.5 px; `e2e/kit-next-design-crop.spec.ts` still green; `pnpm uikit:build && pnpm uikit:qa:quick`
  green; `uikit/src/**` untouched
