## Implementation

- [ ] 1. `coverModel.ts`: the kit crop from the engine's crop window on the trim (+ test).
- [ ] 2. `state/replace.ts`: a cover target; `choose` → `setCoverPhoto` (+ test).
- [ ] 3. `useCoverPhoto.ts`: select, let go, drag, zoom, Rotate, Replace, Remove + toast + focus (+ test).
- [ ] 4. `CoverPhotoHost.tsx` + `coverPhoto.css`: ring, key, bar in `CoverPhotoSlot` (+ test).
- [ ] 5. `useCoverDrop.ts`: the front as a carry drop place (+ test).
- [ ] 6. `CoverScreen.tsx`: slot, drop, `CarryLayer` (+ test).
- [ ] 7. `e2e/polka-cover-photo.spec.ts`: Y1–Y4.

## Manual test scenarios

1. Cover screen of a book with a cover photo: click the front → ring + bar; drag moves it; Ctrl Z undoes the drag, the photo stays selected.
2. Remove → toast `Photo removed from the cover`, focus on the front; Undo brings the photo back.
3. Drag a tray tile onto the bare front → the front lights, the drop puts the photo on.
