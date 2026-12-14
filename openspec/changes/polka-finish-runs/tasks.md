## Implementation

- [x] 1. Publish state and progress event carry `phase` / `done` / `total`; `startPublish` passes them (D4). `publishStore.test.ts` "reducePublish step (P42a)", `startPublish.test.ts` events list (02021e6b).
- [x] 2. `finishRuns.ts`: runs over the three stores, sheet open / close, `unseen`, `onHiddenEnd`, `waits` (D1–D3). `finishRuns.test.ts` U1–U6 (02021e6b).
- [x] 3. `pdfOptions.ts`: per-book options in `photobooks.finish.pdf.v1` (D5). `pdfOptions.test.ts` U8 (02021e6b).
- [x] 4. `hosting.ts` + `finishTestApi.ts`: the e2e hook (D6). `finishTestApi.test.ts` (02021e6b).

## Manual test scenarios

N/A: core only, no UI (P39a draws the sheet).
