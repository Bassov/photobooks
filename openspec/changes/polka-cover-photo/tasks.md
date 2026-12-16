## Implementation

- [x] 1. `coverModel.ts`: the kit crop from the engine's crop window on the trim (+ test).
- [x] 2. `state/replace.ts`: a cover target; `choose` → `setCoverPhoto` (+ test).
- [x] 3. `useCoverPhoto.ts`: select, let go, drag, zoom, Rotate, Replace, Remove + toast + focus (+ test).
- [x] 4. `CoverPhotoHost.tsx` + `coverPhoto.css`: ring, key, bar in `CoverPhotoSlot` (+ test).
- [x] 5. `useCoverDrop.ts`: the front as a carry drop place (+ test).
- [x] 6. `CoverScreen.tsx`: slot, drop, `CarryLayer` (+ test).
- [x] 7. `e2e/polka-cover-photo.spec.ts`: Y1–Y4.

## Manual test scenarios

1. Cover screen of a book with a cover photo: click the front → ring + bar; drag moves it; Ctrl Z undoes the drag, the photo stays selected.
2. Remove → toast `Photo removed from the cover`, focus on the front; Undo brings the photo back.
3. Drag a tray tile onto the bare front → the front lights, the drop puts the photo on.

manual-qa: problem — harness blocked at the welcome screen (the header intercepts the `start-session` click) before the Cover is reached, in all three; not this change. Evidence instead: `e2e/polka-cover-photo.spec.ts` (1 → Y1 Photo selected + Y2; 2 → Y1 Photo removed + Y4; 3 → Y1 Photo carried to the front), all green locally.
