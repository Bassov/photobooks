## Implementation

- [ ] 1. `cover/types`: `CoverTextState`, `oneLine`; `Spine`, `SpineField`, `CoverText` read types from `cover/types`.
- [ ] 2. `CoverFaceView` (`faces`, `tone`, `safe`, `page`, `picture`); `CoverFace` wrapper; safe rule into `CoverFace.css`.
- [ ] 3. `CoverSetView` (`spineMm`, `note`, `faces`, `safe`, `tone`, `picture`); `CoverSet` wrapper passes `{ side: shop.safe, hinge: shop.safe + 3 }`.
- [ ] 4. `CoverPhotoView` with its own `CoverPhotoState`, `Crop` from `SpreadPaper/Slot`; `CoverPhoto` wrapper.
- [ ] 5. Component tests for the three Views; CV01's safe-frame pin renewed (spine side at 8 mm).

## Manual test scenarios

1. Kit `#/feature/cover-editor` Cover scenario: the safe frames' spine-side edges stand 3 mm further in; nothing else moves (CV01 e2e).
