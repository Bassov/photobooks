## Implementation

- [ ] 1. Kit: `BookGrid/motion.ts` (`useBookGridMotion`), re-exported by `BookGrid.tsx`; `BooksDemo.tsx` uses it.
- [ ] 2. Prod: `BooksScreen.tsx` Remove (fade + close-up, hide at once, restore on failure) and Duplicate (spring once relisted).
- [ ] 3. Prod: `library.tsx` focuses A02's yellow button after the last removal.
- [ ] 4. Unit tests (`BooksScreen.test.tsx`, `library.test.tsx`) and e2e M283/M284 in `e2e/polka-start-books.spec.ts`.

## Manual test scenarios

1. `?ui=polka` Books, nine books, 1440 × 900: Remove `Tyrol, March` — the tile fades where it stood, `Iceland, ring road` glides up.
2. Duplicate `Japan, in the rain` — `Thailand, summer 2026` springs one column right past its place and back.
3. Remove the last book — A02 appears with `Choose a photo folder…` focused.
