## Implementation

- [x] 1. `design/photo/photoEdit.ts` (+ test): engine frame → kit crop / fit; kit change → op + step word.
- [x] 2. `design/photo/PhotoPanel.tsx` (+ test) and `design/panel/slots/Photo.tsx`: the kit's `PhotoSection` states, one coalesce key per press.
- [x] 3. `design/photo/CropInDesign.tsx` (+ test), `design/slots/Crop.tsx`: `CropHost` in `Layers`' crop slot; Enter / double click open, Enter / Esc / a press outside end.
- [x] 4. `src/polka/kitDesign.ts` (+ test), `scripts/check-polka-tree.mjs`: door lines for P28b, P24b, P27d, P25c.
- [x] 5. `e2e/polka-design-photo-panel.spec.ts`: P4–P7.

## Manual test scenarios

1. `?ui=polka&fixture=painter`, a spread, `Design`, pick a photo: the Photo section shows the file; drag Zoom, Ctrl Z → back in one step.
   - OK (by e2e): `pnpm agent manual-qa` stops at its `editor-shell` precondition (the polka UI has none); `e2e/polka-design-photo-panel.spec.ts` "P5 … Fit, Zoom, Straighten, Rotate, Flip, each Adjust slider, Reset crop" drives these steps on the painter fixture in Design (a Zoom thumb drag, `Zoom photo` in the Undo tooltip, one Ctrl Z restores the frame) — passed locally.
2. Enter → crop ring and pale photo; drag the photo; Esc → crop ends, frame still picked.
   - OK (by e2e): same harness stop; "P4 … moved, sized by a corner, fitted" presses Enter on the painter fixture, checks the ring on the frame (0.5 px), the pale photo (opacity 0.3, painted left of the frame) and one picture (0.01 px), then Esc ends crop with the Photo section still shown — passed locally. The drag is wave 2's `CropHost` (`e2e/polka-crop.spec.ts` C3, green).
