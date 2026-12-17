## Implementation

- [ ] 1. `design/photo/photoEdit.ts` (+ test): engine frame → kit crop / fit; kit change → op + step word.
- [ ] 2. `design/photo/PhotoPanel.tsx` (+ test) and `design/panel/slots/Photo.tsx`: the kit's `PhotoSection` states, one coalesce key per press.
- [ ] 3. `design/photo/CropInDesign.tsx` (+ test), `design/slots/Crop.tsx`: `CropHost` in `Layers`' crop slot; Enter / double click open, Enter / Esc / a press outside end.
- [ ] 4. `src/polka/kitDesign.ts` (+ test), `scripts/check-polka-tree.mjs`: door lines for P28b, P24b, P27d, P25c.
- [ ] 5. `e2e/polka-design-photo-panel.spec.ts`: P4–P7.

## Manual test scenarios

1. `?ui=polka&fixture=painter`, a spread, `Design`, pick a photo: the Photo section shows the file; drag Zoom, Ctrl Z → back in one step.
2. Enter → crop ring and pale photo; drag the photo; Esc → crop ends, frame still picked.
