## Implementation

- [x] 1. `useFinishButton.ts`: `finishOf` over `finishRuns` (cards, steps), `onPress` opens the sheet; tests
      (`useFinishButton.test.ts`).
- [x] 2. `hiddenToasts.ts`: `hiddenEnd` → done/failed toasts, 8 s clock, taken on opening, `Show`; tests
      (`hiddenToasts.test.ts`).
- [x] 3. `FinishHost.tsx`: start the toasts; the opened card in view with focus; tests incl. R5
      (`FinishHost.test.tsx`).
- [x] 4. `e2e/polka-finish-toasts.spec.ts`: Musts R1–R8 (9 tests green locally).

## Manual test scenarios

1. `?ui=polka&testLibrary`: hold a PDF run at 46 % with the sheet closed; hover Finish: `46 %`, tooltip
   `Saving the PDF, page 14 of 26`.
2. End it done with the sheet closed: the tick toast `The PDF is ready` with `Show`; `Show` opens the sheet with
   the PDF card's `Open pages` focused.
3. Fail it with the sheet closed: the two-line triangle toast and the triangle in Finish until the sheet opens.
