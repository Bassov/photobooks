## Implementation

- [ ] 1. `demo/hosting.ts`: step 3, `row`, `site`, `fresh`, `RUN_MS`, stop `taken`, `setUp`, `retry`, `cancelRun`, `swap`; the run's words and the fresh page's words
- [ ] 2. `SetupRun` component and CSS (rows 29, four marks, hidden words, the failed row's reason)
- [ ] 3. `SetupWay`: step 3 (running / failed foot), step 2 done with `Change` when failed, step 1's `Change` only on step 2, `Set up hosting` runs, the link to the keys
- [ ] 4. `HostingSection` / `KeptKey`: `Set up automatically instead` swaps, the fresh page's facts and notes, status lines
- [ ] 5. Scenarios HS09–HS12
- [ ] 6. `e2e/kit-next-settings-setup-run.spec.ts`

## Manual test scenarios

1. `#/full/settings-hosting-setup?scenario=Choose the address`: `Set up hosting` → the six rows run → the fresh page.
2. `?scenario=Setup failed`: the reason under row 3; `Try again` goes on; `Cancel` back to step 2.
3. `?scenario=Set up, token left`: two note lines; `Forget key…` → the steps again.
4. The keys way's `Set up automatically instead` and the steps' `Already have a bucket? Enter its keys yourself` swap.
