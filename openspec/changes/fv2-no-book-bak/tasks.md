## Implementation

- [x] 1. Regression tests first: `fsaLibraryStorage.test.ts` "save of an existing book writes no book.json.bak" and the `layout.test.ts` overwrite test assert no `.bak`; both failed on the old code (vitest: 2 failed / 27 passed), pass after the fix.
- [x] 2. `layout.ts`: drop the `.bak` rotation, `BOOK_JSON_BAK` and the `rotateBak` option; update both callers in `fsaLibraryStorage.ts` (commit 15cb61eb).
- [x] 3. Spec delta for `library-storage` and `docs/future-architecture.md` lines on `.bak` (commit 15cb61eb).

## Manual test scenarios

N/A: storage adapter only, no UI; unit tests over the in-memory FSA fake cover the behaviour.
