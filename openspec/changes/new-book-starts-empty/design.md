## Decisions

1. `createAndImport` begins no making, sort or fill: a plain `folder` read into the new book. Its progress feeds the tray's `importProgressStore` (as Change folder does) unless the caller listens: the tray's `Reading photos` line.
2. `placeResumedMaking` goes. A `making` mark still parses and reads on as a `folder` read: the mark ends, nothing is placed.
3. `placeMadeBook` and its date-then-name order move to `src/polka/sample/placeMadeBook.ts`: only the sample trip is laid out by the app; `makingStore`, `MakingHost` and `makingModel` stay as they are (the sample is their only producer now).
4. e2e that needed a filled new book press the tray's `Fill empty frames` through one fixture (`e2e/fixtures/madeBook.ts` `fillMadeBook`), which first checks the book came empty.

## Touch-set & Test Plan

| File                                                                                               | Why                                                     |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `src/editor/session/bookFromFolder.ts`                                                             | no making, no fill; plain read; tray progress           |
| `src/editor/photoRootSession.ts`                                                                   | a `making` mark reads on without a fill                 |
| `src/polka/sample/placeMadeBook.ts`                                                                | the sample's fill, moved                                |
| `src/polka/sample/openSampleBook.ts`                                                               | imports it                                              |
| `e2e/polka-new-book-starts-empty.spec.ts`                                                          | Done when (40 photos; place, reload; old `making` mark) |
| `e2e/fixtures/madeBook.ts`, `e2e/fixtures/polkaPhotoPipeline.ts`                                   | fill by the tray's button; read end without the toast   |
| `e2e/polka-book-making.spec.ts`, `e2e/polka-making-left.spec.ts`, `e2e/polka-thumbs-fling.spec.ts` | the new behaviour                                       |

- Reuse: the tray's fill, `importProgressStore`, `__pbHoldRead`.
- Tests: unit `bookFromFolder.test.ts`, `photoRootSession.test.ts`, `placeMadeBook.test.ts`; e2e above.
- Docs: `docs/design.md` names only the kit's `book-making` scenario (unchanged): no doc change.
