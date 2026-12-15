## Implementation

- [x] 1. `shows.ts` + test: `goOf`, `places()`, `kitRow`, `show`, the one-page and several-pages goes
      (`shows.test.ts`, eb78cc7d).
- [x] 2. `reveal.ts` + test: the cell by role and name, scrolled to the middle, retried on frames
      (`reveal.test.ts`, eb78cc7d).
- [x] 3. `useCheck.ts`: the rows keep `spreadId` / `itemId`, found by core `preflight` for one-page rows
      (`useCheck.test.ts`, eb78cc7d).
- [x] 4. `FinishHost.tsx` + `finish.css`: `onShow`, `closeThen`, a null row's `Show` hidden
      (`FinishHost.test.tsx`, eb78cc7d).
- [x] 5. `e2e/polka-finish-show.spec.ts`: W1–W4 (4 passed locally).

## Manual test scenarios

1. `?ui=polka&testLibrary`: Finish, a one-page row's `Show`: the spread opens with the frame picked.
2. A several-pages row's `Show`: the sheet closes onto the whole book.

manual-qa: problem (harness) — both scenarios blocked at the welcome screen (`start-session` click intercepted by
its header), the editor never reached; covered by `e2e/polka-finish-show.spec.ts` W1, W2 (4 passed).
