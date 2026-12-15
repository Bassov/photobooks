## Implementation

- [ ] 1. `shows.ts` + test: `goOf`, `places()`, `rowsFor`, the one-page and several-pages goes.
- [ ] 2. `reveal.ts` + test: the cell by role and name, scrolled to the middle, retried on frames.
- [ ] 3. `useCheck.ts`: the rows keep `spreadId` / `itemId`, found by core `preflight` for one-page rows.
- [ ] 4. `FinishHost.tsx` + `finish.css`: `onShow`, `closeThen`, a null row's `Show` hidden.
- [ ] 5. `e2e/polka-finish-show.spec.ts`: W1–W4.

## Manual test scenarios

1. `?ui=polka&testLibrary`: Finish, a one-page row's `Show`: the spread opens with the frame picked.
2. A several-pages row's `Show`: the sheet closes onto the whole book.
