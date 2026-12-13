## Decisions

1. One source: `book/demo/trayOf.ts` `trayOf(book, cover)`: placed = in a frame or the cover's photo (hand-off
   4.8), `lowRes` only while a frame prints it; `coverOn` = the cover's photo unless its place is bare. The count
   stays `trayCounts`.
2. `BookDemo`'s tray starts from `trayOf(book, coverOn(cover))`; Arrange's overrides and the review's removals
   stay. `SettingsDemo` renders `BookDemo`, so `Pages taken away` follows.
3. `CoverDemo`'s Cover and Endpaper trays use `trayOf(BOOK, coverOn(cover))`.
4. Scenarios (R2): `Empty frames` = 7–8 with 06 removed; `Custom, 10 frames` = 05 and 06; `Custom, a layout
taken` takes `One per page` (Shuffle's pick for two photos).
5. Left: book-at-rest trays (`SAMPLE_PHOTOS`, pinned equal to `trayOf(BOOK, 91)`) and off-lane
   `design/demo/photos.ts`.
6. Kit-only, no new tokens or primitives; the placed tile keeps its 0.38 opacity.

## Touch-set & Test Plan

| Path                                                                   | Why                                |
| ---------------------------------------------------------------------- | ---------------------------------- |
| `uikit/next/src/book/demo/trayOf.ts`                                   | the one source                     |
| `uikit/next/src/book/demo/trayOf.test.ts`                              | unit                               |
| `uikit/next/src/book/demo/BookDemo.tsx`                                | tray                               |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                              | trays                              |
| `uikit/next/src/book/scenarios/drag-place-replace/01-arrange-photo.ts` | M270                               |
| `uikit/next/src/book/scenarios/layouts-shuffle/09-custom.ts`           | M271                               |
| `e2e/kit-next-r89-book-counts.spec.ts`                                 | numbers per scenario, tile opacity |
| `e2e/kit-next-book-arrange-photo.spec.ts`                              | DP01 pins                          |
| `e2e/kit-next-book-carry.spec.ts`                                      | drop on 7–8                        |
| `e2e/kit-next-book-custom.spec.ts`                                     | two-photo row                      |
