## Implementation

- [x] 1. `PagesGroup`, `NumbersGroup` out of `BookSettings`; `Row` `off`; `Start at`'s wrong number, its line and Esc (`e2e/kit-next-cover-settings-pages.spec.ts` "Start at", "BS07")
- [x] 2. `SettingsDemo`: the book under the pages, the frame drawn again with the popover standing and the focus on the Pages field; the toast's three forms and `Undo` (spec "more pages", "BS06", "stepper's ends")
- [x] 3. `EndpapersContext` in `FlatplanCell`; the cells leave and come back in 240 ms with their photo (spec "BS05")
- [x] 4. Scenarios BS05–BS07; `pages/rd-cover.ts` notes

## Manual test scenarios

1. BS05: `Endpapers` on and off; the cells come back with the photo.
2. BS01: `+` / `−` and a typed 22; the toast and `Undo`.
3. BS07: the four rows off; `Show` on.
