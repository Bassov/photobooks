# demo-photo-values

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-photo-values
Status: done

## Scope

Designer item B3 (`shared/design/demo-behaviour/spec.md` §3.3): in the kit's `#/demo` › Design, every control of the
Inspector's Photo section changes the selected frame's photo. `PhotoSection` gains `crop?: Crop` and
`onCrop?: (change: (c: Crop) => Crop) => void`; without them it keeps its local state (the rd-design feature page).
Straighten, Rotate right / left, Flip horizontal / vertical, the Adjust sliders and `Reset adjustments`, `Reset crop`
and a double click on the Zoom and Straighten rows write the frame's `Crop` (pure helpers in `design/demo/crop.ts`).
Not Undo steps in Design; no status sentence or toast. Keeping the crop when leaving Design is B6, not here.

- [ ] `#/demo` Design, hero selected: Straighten 10° → wrapper `rotate(10deg)`, no page colour at the frame's corners;
      Flip horizontal swaps the halves; Rotate right → `turn` 1; Brightness +50 → mean luminance up; double click on
      Zoom reads `100 %`, on Straighten `0°`; `Reset crop` resets zoom / position / straighten, keeps turn, flips, Adjust.
- [ ] Unit tests for the crop maths (flip with an odd turn, rotate + `clampCrop`, reset).
- **Browser check:** `e2e/kit-next-demo-fix-photo-values.spec.ts` (paint probes, 1440 × 900).
