## Implementation

- [ ] 1. `demo/book.ts`: `designSpreadOf`, `madeSpreadOf`, `OpenBook.design` gone, `masterList`; units in `book.test.ts`
- [ ] 2. `SampleBook.masters` / `masterList` read by `paperOf` and `SpreadPaper`
- [ ] 3. `DesignDemo` `book` prop, styles lifted from `FramePanel`, `DesignStart.styles` / `stack`
- [ ] 4. `editDemo` `walk` prop
- [ ] 5. `DesignPart` and the Masters part in `BookPart`
- [ ] 6. `e2e/kit-next-demo-design.spec.ts`

## Manual test scenarios

1. `#/demo?scenario=Spread`: Design, move the hero, Hairline, turn s1 4°, Body frame, Arrange: all shown; Preview too.
2. Design's Back: Masters; master A, page numbers off, Done: spreads of A without numbers.
