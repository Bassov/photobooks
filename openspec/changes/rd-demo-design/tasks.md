## Implementation

- [x] 1. `demo/book.ts`: `designSpreadOf`, `madeSpreadOf`, `OpenBook.design` gone, `masterList`; units in `book.test.ts`
      (7 new tests, 9fbd835a)
- [x] 2. `SampleBook.masters` / `masterList` read by `paperOf` and `SpreadPaper` (`masterAt`; unit "draws the book's
      masters on its papers")
- [x] 3. `DesignDemo` `book` prop, styles lifted from `FramePanel`, `DesignStart.frameStyles` / `stack` (e2e Design
      round trip)
- [x] 4. `editDemo` `walk` prop (e2e Masters test)
- [x] 5. `DesignPart` and `MastersPart`; `BookPart` follows the walk's `at` (e2e: all three tests)
- [x] 6. `e2e/kit-next-demo-design.spec.ts` (3 tests green; neighbour lanes 344 passed)

## Manual test scenarios

1. `#/demo?scenario=Spread`: Design, move the hero, Hairline, turn s1 4°, Body frame, Arrange: all shown; Preview too.
2. Design's Back: Masters; master A, page numbers off, Done: spreads of A without numbers.

Manual QA: the agent manual-qa does not drive the kit's `#/demo` (it waits for the product's editor shell); both
scenarios are walked by the product's own controls in `e2e/kit-next-demo-design.spec.ts` (OK, 3 passed), and
`pnpm uikit:qa:quick` passed 63/63.
