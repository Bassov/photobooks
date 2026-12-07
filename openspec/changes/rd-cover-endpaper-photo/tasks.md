## Implementation

- [x] 1. `EndpaperPhoto` + `useEndpaperPhoto`: photo across the sheet at its focus, ring and bar, crop, Remove + toast. (e2e EP02, EP03, Remove)
- [x] 2. `EndpaperSheet`: `selection` slot and the carry outline. (e2e EP05)
- [x] 3. `useCarry`: an optional `place` (selector, sentence, drop), a start held over it. (e2e EP05, tray drag; `kit-next-book-carry` green)
- [x] 4. `CoverDemo`: endpaper state with the switch, the carry on the Endpaper screen's tray, Undo. (e2e EP06, EP08)
- [x] 5. `FlatplanCell`: the endpaper cells' photo (both while on, one when off). (e2e EP08)
- [x] 6. Scenarios EP02, EP03, EP05, EP06, EP08 (the page's endpaper notes already say it). (`02-endpaper-photo.ts`)
- [x] 7. `e2e/kit-next-cover-endpaper-photo.spec.ts`: 9 tests green; kit-next-cover/book/pages 274 green.

## Manual test scenarios

1. `#/full/endpapers` EP01: carry a tray photo over the sheet, drop; click it; Remove; Undo; Whole book cells.
