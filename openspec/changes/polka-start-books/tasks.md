## Implementation

- [x] 1. `booksView.ts` + unit tests: summary → tile, line, sort (`Created` by listing order), search, failure words, places.
- [x] 2. `TileCover.tsx` / `.css` + unit test: photo / cloth / title face.
- [x] 3. `BooksScreen.tsx` / `.css`, `library.tsx` routing and listing, `StartToasts` context; unit tests with the session double (its new spies).
- [x] 4. `e2e/polka-start-books.spec.ts`: L1–L13 against the kit.

## Manual test scenarios

1. `/?ui=polka` with a library of books: grid, head, "…" menu, rename, duplicate, search, sort.
2. Remove the last book: A02 `Books are kept in <name>` with the toast.
3. Change folder to an empty folder: A02 with the `Books are now kept in <name>` toast and `Switch back`; pressed, the toast goes (the books coming back waits on the session's one library id).

QA: `pnpm agent manual-qa` blocked at the welcome step for all three (header intercepts the `start-session` click; harness, not product). Covered instead by `e2e/polka-start-books.spec.ts`: 1 → L1–L5, L7, L8 OK; 2 → L6 last book OK; 3 → L9 OK. ui-review: states L2, reading L10, empty/no-match L6/L7, scroll L12, widths L11 — no findings.
