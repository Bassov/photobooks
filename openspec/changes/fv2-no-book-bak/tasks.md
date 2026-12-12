## Implementation

- [ ] 1. Regression tests first: `fsaLibraryStorage.test.ts` "save of an existing book writes no book.json.bak" and the `layout.test.ts` overwrite test assert no `.bak`; see them fail on the old code.
- [ ] 2. `layout.ts`: drop the `.bak` rotation, `BOOK_JSON_BAK` and the `rotateBak` option; update both callers in `fsaLibraryStorage.ts`.
- [ ] 3. Spec delta for `library-storage` and `docs/future-architecture.md` lines on `.bak`.

## Manual test scenarios

N/A: storage adapter only, no UI; unit tests over the in-memory FSA fake cover the behaviour.
