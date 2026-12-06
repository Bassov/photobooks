## Implementation

- [x] 1. `matchBooks` (`BooksHead/search.ts`) and the controlled `query` in `BooksHead` — e2e "narrows on every keystroke".
- [x] 2. `NoMatch` component + CSS over `EmptyState` and `Link` — e2e "B08: NoMatch stands where…".
- [x] 3. `BooksDemo`: query state, filter after sort, NoMatch in a live region, `Clear the search` focus; `query?` in `BooksState` — e2e "`Clear the search` clears…".
- [x] 4. Scenarios B07, B08, B14 in `start/scenarios/recents-home/` — e2e B07 / B08 / one-book tests; kit-next-start-books list pin.
- [x] 5. `e2e/kit-next-start-search.spec.ts` (spec §6 S4 line) — 6 passed; all `e2e/kit-next-*` 205 passed.

## Manual test scenarios

1. `#/feature/recents-home?scenario=Books`: type `in` letter by letter: the grid narrows each key; × and Esc restore the nine.
2. `?scenario=Search: no match`: NoMatch at the first book's place; `Clear the search` returns the nine and puts the caret in the field.
