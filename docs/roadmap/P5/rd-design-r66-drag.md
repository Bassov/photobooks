# rd-design-r66-drag

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r66-drag
Status: done

Round 66 of the redesign stage `rd-design` (Designer parity 2026-12-08, NOT PASS). Kit only, new tree (`uikit/next/`): two Musts about interactions on the Design surface.

## Scope

- [x] M217: where a guide's strip lies over a frame's turn place (the selected frame's upper right corner, the guide 9.4 px above it), the pointer shows the turn image, not the guide's `row-resize`; a drag there turns (rd-design-1: the place comes before what lies under). Off the place the guide keeps its resize cursor. The cursor order follows the press order once: turn place, then handles, then guide.
- [x] M218: every drag or key that changes a frame is one step of Undo (spec rd-design 4.1): a move, a size (one frame or the group's box), a turn and each arrow-key nudge; one step per drag, not per pointer move. Ctrl Z takes it back, Ctrl Shift Z does it again.
- [x] New `e2e/kit-next-design-r66-drag.spec.ts` (1440 × 900): the cursor of `elementFromPoint` at the corner/guide crossing is the turn cursor and a drag there turns (Ctrl Z: Angle 0°); away from the corner on the guide `row-resize`; a move by (10, 34), a size drag and a nudge return to their start ±0.5 on Ctrl Z and come back on Ctrl Shift Z. Every changed `kit-next-design-*` spec green.
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Frame selected`: select s1, hover 11 px right and up of its upper right corner (the guide there): the turn image; drag s1, Ctrl Z puts it back.
