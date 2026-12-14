## Implementation

- [ ] 1. Publish state and progress event carry `phase` / `done` / `total`; `startPublish` passes them (D4).
- [ ] 2. `finishRuns.ts`: runs over the three stores, sheet open / close, `unseen`, `onHiddenEnd`, `waits` (D1–D3).
- [ ] 3. `pdfOptions.ts`: per-book options in `photobooks.finish.pdf.v1` (D5).
- [ ] 4. `hosting.ts` + `finishTestApi.ts`: the e2e hook (D6).

## Manual test scenarios

N/A: core only, no UI (P39a draws the sheet).
