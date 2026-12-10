# rd-design-crop-corners

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-crop-corners
Status: done

## Scope

Redesign program stage `rd-design`, item D32 (Owner Q-41: D31 → D32 → B25): in Design's Crop the photo is sized by
the four corners of its extent, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design-3` and
the Designer spec `rd-design-3` (§2.2, §3.1 corners, §3.2, §3.3, §3.4, §4 PD11–PD13 and checks 1 (corners + status
line), 2 and 5 (Design part), §5 D32), built on D31's `extentOf` and `PhotoExtent`. Owner decisions D8, D9, D10.11.
Not here: Arrange (`PhotoInFrame` render path, `PhotoBar` rounding, its Undo step: B25).

- [ ] `sized(from, corner, dxPx, dyPx, box, angle, photo, contain, alt)` exported from
      `book/PhotoInFrame/PhotoInFrame.tsx`: se +100, +66.69 on PD10 gives zoom 173.35 ± 0.05 with the opposite corner
      within 0.25 px; se −200, −133.4 stops at about 132 % (the extent's right edge on the frame's); Alt keeps the
      middle; zoom kept to 0.01 % within 100–400
- [ ] In Crop the extent shows four round 9 × 9 corners on its corners, each in a 15 × 15 hit (`book/PhotoExtent`);
      a corner drag sizes the photo (`CropBox`), the opposite corner stays, Alt the middle; `data-sizing` on the table
      carries the corner's cursor while held; not an Undo step
- [ ] The inspector's Zoom field shows `Math.round(crop.zoom)` live; the status line reads `The photo moves inside its
frame. Drag a corner to size it`
- [ ] `photos-in-design` gains PD11 `The photo sized by a corner`, PD12 `A fitted photo in crop`, PD13 `A turned frame
in crop`
- **Browser check:** `/uikit/next/#/full/photos-in-design?scenario=The%20photo%20moved%20in%20its%20frame` at
  1440 × 900: four round corners stand on the pale extent's corners; dragging the lower-right one out grows the photo
  with the upper-left corner still and Zoom reading 173 % at (+100, +66.69); dragging it in stops when the extent's
  right edge meets the frame's.
- **Done when:** `e2e/kit-next-design-crop.spec.ts` green at 1440 × 900 for spec §4 checks 1 (corners, status line),
  2 and 5 (Design) and PD12's extent 238.93 × 159.34 at (258.45, 256.93), ≤ 0.5 px; `PhotoInFrame.test.ts` green;
  `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
