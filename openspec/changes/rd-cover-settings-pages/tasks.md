## Implementation

- [x] 1. `PagesGroup`, `NumbersGroup` out of `BookSettings`; `Row` `off`; `Start at`'s wrong number, its line and Esc (`e2e/kit-next-cover-settings-pages.spec.ts` "Start at", "BS07")
- [x] 2. `SettingsDemo`: the book under the pages, the frame drawn again with the popover standing and the focus on the Pages field; the toast's three forms and `Undo` (spec "more pages", "BS06", "stepper's ends")
- [x] 3. `EndpapersContext` in `FlatplanCell`; the cells leave and come back in 240 ms with their photo (spec "BS05")
- [x] 4. Scenarios BS05–BS07; `pages/rd-cover.ts` notes

## Manual test scenarios

1. BS05: `Endpapers` on and off; the cells come back with the photo.
2. BS01: `+` / `−` and a typed 22; the toast and `Undo`.
3. BS07: the four rows off; `Show` on.

- harness: `pnpm agent manual-qa` drives the production editor, not the kit; walked by `e2e/kit-next-cover-settings-pages.spec.ts` with real pointer and keys (7/7) and `pnpm uikit:qa:quick` (63 passed, 0 console errors).
- OK 1: BS05 cells back with the photo (paint), gone again in 240 ms; arrows step over them.
- OK 2: BS01 `+` → 28 pages, `−` and ↓ → `1 spread removed.`, 22 → `2 spreads removed. Their 4 photos are back in the tray.`, Undo → 26.
- OK 3: BS07 four rows disabled with values kept, `Show` on → enabled.
