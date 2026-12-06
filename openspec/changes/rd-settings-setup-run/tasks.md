## Implementation

- [x] 1. `demo/hosting.ts`: step 3, `row`, `site`, `fresh`, `RUN_MS`, stop `taken`, `setUp`, `retry`, `changeAddress`, `swap`; the run's words and the fresh page's words (5eed805c; `e2e/kit-next-settings-setup-run.spec.ts` HS09, HS06 → the run)
- [x] 2. `SetupRun` component and CSS (rows 29, four marks, hidden words, the failed row's reason) (5eed805c; HS09, HS10 boxes and colours)
- [x] 3. `SetupWay`: step 3 (running / failed foot), step 2 done with `Change` when failed, step 1's `Change` only on step 2, `Set up hosting` runs, the link to the keys (5eed805c; HS10 Cancel and Change)
- [x] 4. `HostingSection` / `KeptKey`: `Set up automatically instead` swaps, the fresh page's facts and notes, status lines (5eed805c; HS11, HS12, the two links)
- [x] 5. Scenarios HS09–HS12 (5eed805c)
- [x] 6. `e2e/kit-next-settings-setup-run.spec.ts` (7 passed; `kit-next-settings-*` 69 passed; `kit-next-index` + `kit-next-pages` 38 passed)

## Manual test scenarios

1. `#/full/settings-hosting-setup?scenario=Choose the address`: `Set up hosting` → the six rows run → the fresh page.
2. `?scenario=Setup failed`: the reason under row 3; `Try again` goes on; `Cancel` back to step 2.
3. `?scenario=Set up, token left`: two note lines; `Forget key…` → the steps again.
4. The keys way's `Set up automatically instead` and the steps' `Already have a bucket? Enter its keys yourself` swap.

- OK: 1–4 walked headless by `e2e/kit-next-settings-setup-run.spec.ts` (Playwright, 1440 × 900, `page.clock`, paint by `elementFromPoint`); `pnpm uikit:build && pnpm uikit:qa:quick` 63 passed. Agent manual-qa cannot drive the kit (it waits for the prod editor shell), so the kit walk stands in for it.
- ui-review: tokens only (`--ink`, `--ink-2`, `--ink-3`, `--hair`), marks differ by shape (tick, ring, dot, triangle), hidden words per row, the reason `role="alert"`, focus on `Try again` / `Check again`. Low: while the run goes no control has focus (the pressed `Set up hosting` is gone; the spec names no target).
