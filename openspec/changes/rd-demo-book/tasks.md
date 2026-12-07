## Implementation

- [x] 1. `at` and `keepBook` joins with units (`uikit/next/src/demo/joins.ts`, `joins.test.ts`)
- [x] 2. BookPart: the making with `made()`, the frame from the session, a `null` walk for later places
- [x] 3. rd-book's frame: `at`, `keepBook` (spreads, pages, title through the bar's `onTitle`), `toBooks` on Back
- [x] 4. Preview in the walk on the session's book as it prints (`PreviewSpread`)
- [x] 5. `e2e/kit-next-demo-book.spec.ts` (8 cases, green; book/paper/demo specs green)

## Manual test scenarios

1. `#/demo`: `Try the sample trip`, `Skip`: the whole book, the select `Whole book`.
2. Open pages 13–14 (select `Spread`), `Whole book`; rename in the bar; `Books`: the tile first, new title.
3. Open the tile, pages 7–8, Shuffle, `Preview`: the same layout, flat; `Back to editing`.
