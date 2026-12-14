## Implementation

- [x] 1. `schema.ts`: `pageNumbering.position?` (`outer` / `centre` / `inner`); a saved book without it loads and saves byte-identical (R4). Test: `src/core/bookPageNumbers.test.ts` "R4: a book without a page-number place".
- [x] 2. `pageNumbers.ts`: `bookPageNumberPosition(book)` (book place, else the default master's, else `outer`); `setPageNumbering` keeps `position`. Test: `bookPageNumbers.test.ts` "bookPageNumberPosition", "keeps the numbering it already had".
- [x] 3. `pageNumbers.ts` + `applyBookOp.ts`: `setBookPageNumbers { show?, position? }` (position → book + every number-showing master; show false/true → every master). Test: `bookPageNumbers.test.ts` "setBookPageNumbers".
- [x] 4. `bookHistory.ts`: the op is one `Page numbers` step; one undo restores the book and every master. Test: `src/editor/bookHistoryPageNumbers.test.ts`.

## Manual test scenarios

N/A (core only, no UI; P37c draws it).
