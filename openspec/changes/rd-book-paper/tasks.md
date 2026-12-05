## Implementation

- [x] 1. `book/demo/layouts.ts` (ten layouts, `layoutsFor`) and `book/demo/book.ts` (pages 7–8) — `e2e/kit-next-book-paper.spec.ts` "the ten layouts"
- [x] 2. `SpreadPaper` and `SpreadOnTable` with their CSS — PW01 box, frames and paint tests
- [x] 3. `book/scenarios.ts`, PW01 scenario file, `BookDemo` — PW01 Design / Back test
- [x] 4. `pages/rd-book.ts`: eight features with notes, built from scenario files — manifest test
- [x] 5. `e2e/kit-next-book-paper.spec.ts`; index pin 4 → 8, pager pin 22 → 26

## Manual test scenarios

1. `/uikit/next/#/full/pasteboard-workspace?scenario=Spread` at 1440 × 900: pages 7–8 on the table above the bar; four photos, the empty frame reads `Drop a photo`; Back shows the whole book stand-in; Design keeps the spread.
2. `/uikit/next/#/screen/book`: eight features; only `Spread on the table` built.
