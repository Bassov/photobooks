# review-f14-open-parses-twice

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f14-open-parses-twice
Status: done

## Scope

Review finding 14: opening a book read and parsed every other book in the library twice (listing + one load each) while the busy gate was held, only to order thumbnail priority.

- [x] Opening a book parses no other book's `book.json` inside the busy gate; the other-books pass runs after the open's priority phase, stops when the book is left or switched, and still verifies other books' photos before the lazy import.
- [x] Unit test with a 20-book FSA library (fails on main: 38 reads inside the gate).
- **Done when:** the test above is green, existing priority / book-switch tests pass unedited, `e2e/filmstrip*`, `e2e/photo-id-reopen-rescan*`, `e2e/open-save*` pass unedited.
- **Browser check:** none (no UI change); e2e above.
- **Hard nos:** no library summary index; no autosave changes; no `src/polka/**`, `src/editor/projectSession.ts`, `uikit/**`.
