## Implementation

- [ ] 1. New `EndpaperPhoto/EndpaperPhotoView.tsx`: `EndpaperImageView` (photo `{ id, src, alt, ratio, crop }`,
      `tone?`, `picture?`) and `EndpaperSelectionView` (its own `EndpaperPhotoState`); `EndpaperPhoto.tsx` the demo
      wrappers with today's signatures; a caller's picture box in `EndpaperPhoto.css`.
- [ ] 2. `ShopList/ShopList.tsx`, `BookSettings/PagesGroup.tsx`, `BookSettings/PrintGroup.tsx`: `shops` by props
      (types and rules from `cover/shop`, `cover/settings`); the stepper's range and `pagesTaken?` on PagesGroup.
- [ ] 3. New `BookSettings/BookSettingsView.tsx` (`shops`, `pages?`, `pagesTaken?` passed down);
      `BookSettings.tsx` the demo wrapper (sample `SHOPS`) under today's name.
- [ ] 4. Import paths only: `NumbersGroup`, `SizeGroup`, `SizeList`, `EndpaperSheet` from `cover/settings`,
      `cover/tone`; door lines in `src/polka/kitCover.ts` that `check:polka-tree` takes (others in the PR body).
- [ ] 5. Component tests: Views from plain props; empty `shops`; `pagesTaken`; wrappers give today's markup.

## Manual test scenarios

N/A: kit-only prep, no product user; with default props nothing paints differently (kit e2e specs run unedited).
