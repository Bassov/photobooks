## Implementation

- [ ] 1. `booksView.ts` + unit tests: summary → tile, line, sort (`Created` by listing order), search, failure words, places.
- [ ] 2. `TileCover.tsx` / `.css` + unit test: photo / cloth / title face.
- [ ] 3. `BooksScreen.tsx` / `.css`, `library.tsx` routing and listing, `StartToasts` context; unit tests with the session double (its new spies).
- [ ] 4. `e2e/polka-start-books.spec.ts`: L1–L13 against the kit.

## Manual test scenarios

1. `/?ui=polka` with a library of books: grid, head, "…" menu, rename, duplicate, search, sort.
2. Remove the last book: A02 `Books are kept in <name>` with the toast.
3. Change folder to an empty folder: A02 with `Switch back`; pressed, the books are back.
