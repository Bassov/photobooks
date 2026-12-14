## Implementation

- [x] 1. Kit: `BookGrid/motion.ts` (`useBookGridMotion`), re-exported by `BookGrid.tsx`; `BooksDemo.tsx` uses it. (1c325869; kit-next-demo-start e2e unedited green)
- [x] 2. Prod: `BooksScreen.tsx` Remove (fade + close-up, hide at once, restore on failure) and Duplicate (spring once relisted). (e2e `M283 Remove and Duplicate move`)
- [x] 3. Prod: `library.tsx` focuses A02's yellow button after the last removal. (e2e `M284 …`, red without the fix)
- [x] 4. Unit tests (`BooksScreen.test.tsx`, `library.test.tsx`) and e2e M283/M284 in `e2e/polka-start-books.spec.ts`.

## Manual test scenarios

1. `?ui=polka` Books, nine books, 1440 × 900: Remove `Tyrol, March` — the tile fades where it stood, `Iceland, ring road` glides up.
2. Duplicate `Japan, in the rain` — `Thailand, summer 2026` springs one column right past its place and back.
3. Remove the last book — A02 appears with `Choose a photo folder…` focused.

manual-qa: problem (harness) — all three blocked at the welcome screen (`start-session` click intercepted by the welcome header); not driven. Evidence instead: e2e M283 Remove / Duplicate / reduced motion and M284 in `e2e/polka-start-books.spec.ts`, green ×3 (`--repeat-each=3 --workers=3`).
