## Decisions

1. R1 pattern (spec §2): the drawing part moves to a new `<Name>View.tsx`, the old name stays the demo's wrapper
   with today's signature. `BookSettings` follows it too (`BookSettingsView.tsx`, `BookSettings.tsx` the wrapper on
   the sample `SHOPS`), so `uikit/src/demo/sizePopover.tsx` (outside `cover/`) is unedited. This takes the place of
   the spec's `BookSettingsDemo.tsx`.
2. `pagesTaken?: (from, to) => void`, after `onChange` when the stepper lowers the count: the stage takes the
   spreads that go and says the kit's `takenText` (P37b). Nothing is drawn by it.
3. No `Generic` constant outside `demo/`: the fallback shop is the first built-in shop of `shops`. An empty list
   shows no rows, no headings, no range, no shop's line, and the field says `Generic`.
4. `EndpaperImageView` takes `tone?` (the ground) and `picture?` (in a `.pk-endphoto-picture` box turned with the
   crop); `focus?` is optional (the middle by default).
5. No door lines: `check:polka-tree` holds the door to `COVER_MODULES` in `scripts/check-polka-tree.mjs` (off
   limits); the PR body lists them.

## Touch-set & Test Plan

| Path                                                      |
| --------------------------------------------------------- |
| `uikit/src/cover/EndpaperPhoto/EndpaperPhotoView.tsx`     |
| `uikit/src/cover/EndpaperPhoto/EndpaperPhoto.tsx`         |
| `uikit/src/cover/EndpaperPhoto/EndpaperPhoto.css`         |
| `uikit/src/cover/EndpaperPhoto/EndpaperPhotoView.test.ts` |
| `uikit/src/cover/BookSettings/BookSettingsView.tsx`       |
| `uikit/src/cover/BookSettings/BookSettings.tsx`           |
| `uikit/src/cover/BookSettings/BookSettingsView.test.ts`   |
| `uikit/src/cover/BookSettings/PagesGroup.tsx`             |
| `uikit/src/cover/BookSettings/PrintGroup.tsx`             |
| `uikit/src/cover/ShopList/ShopList.tsx`                   |
| `uikit/src/cover/BookSettings/NumbersGroup.tsx`           |
| `uikit/src/cover/BookSettings/SizeGroup.tsx`              |
| `uikit/src/cover/SizeList/SizeList.tsx`                   |
| `uikit/src/cover/EndpaperSheet/EndpaperSheet.tsx`         |

- Reuse: `cover/shop.ts` (`Shop`, `shopLine`, `shopWarnings`), `cover/settings.ts`, `cover/tone.ts`.
- Tests: unit (Views from plain props, empty `shops`, `pagesTaken`, wrappers' markup equal); e2e: the kit cover,
  endpaper and book-settings specs unedited.
