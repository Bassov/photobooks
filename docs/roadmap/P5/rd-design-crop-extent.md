# rd-design-crop-extent

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-crop-extent
Status: done

## Scope

Redesign program stage `rd-design`, item D31 (Owner Q-41: D31 → D32 → B25): in Design's Crop the photo's whole
extent is seen outside its frame, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design-3`
4.1 and the Designer spec `rd-design-3` (§2.1, §3.1 without corners, §3.2 first two bullets, §4 checks 1 and 3, §5
D31). Owner decisions D8, D9, D10.11. Not here: the corners and `sized` (D32), the `MOVING` words (D32), Arrange (B25).

- [ ] `extentOf(crop, aspect, photo, contain)` exported from `book/PhotoInFrame/PhotoInFrame.tsx` gives the photo's
      whole extent as `SlotPhoto` draws it (PD10: w 1.4000, h 1.7568, cx −0.1200, cy 0.0318; quarter-turned and
      flipped cases match `SlotPhoto`'s CSS maths)
- [ ] New `book/PhotoExtent`: in Crop the frame's photo is drawn whole at opacity 0.3 outside its frame (a clip-path
      hole leaves the frame's inside untouched) with a 1 px ink line round its extent; a styled frame uses
      `.pk-slot-in`'s box
- [ ] A press on the pale part moves the photo as a press inside the frame does; a press outside both ends Crop with
      the frame selected; the wheel over the pale part leaves Zoom alone
- **Browser check:** `/uikit/next/#/full/photos-in-design?scenario=The%20photo%20moved%20in%20its%20frame` at
  1440 × 900: the hero's whole photo shows pale around the frame with a thin ink line; a drag on the pale part moves
  the photo; a click on the table at (700, 500) ends Crop with the hero selected and the pale photo gone.
- **Done when:** `e2e/kit-next-design-crop.spec.ts` green at 1440 × 900 for spec §4 checks 1 (without corners) and 3
  (≤ 0.5 px; paint probes at (180, 215) and (300, 450) differ from after Esc; frame inside unchanged);
  `PhotoInFrame.test.ts` and `design/demo/crop.test.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green;
  `uikit/src/**` untouched
