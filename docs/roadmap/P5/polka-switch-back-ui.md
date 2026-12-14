# polka-switch-back-ui

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-switch-back-ui
Status: done

## Scope

- [ ] Start's `Switch back` toast (after Change folder, rd-prod-w1 Must L9) calls the session's `switchBackLibrary()`; on success Start re-reads the books (the previous library's books are listed again) and the toast is gone; on a failed result the toast goes and Start stays as it is.
- [ ] Callers: `BooksScreen.tsx` `choose()` is the only path that shows `Switch back`; `FirstRunScreen.tsx`'s two `Change folder` links call `changeLibraryFolder` without the toast (left out).
- [ ] Unit: `BooksScreen.test.tsx` "changes the folder … Switch back" asserts the call and the re-listing; the session double gains `switchBackLibrary`.
- [ ] e2e: `e2e/polka-start-books.spec.ts` `L9`: after `Switch back` the heading is back to `Your books`, 9 tiles of `NINE`, no toast.
- **Browser check:** `e2e/polka-start-books.spec.ts` L9.

## Done when

- L9 e2e passes with the 9 books asserted; BooksScreen unit green; ≤6 source files (tests count).
