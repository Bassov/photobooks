## Implementation

- [x] 1. `e2e/polka-site-perf.spec.ts`: gate the site-export and publish worker messages; a functional run of each job with a drag (frame moved, job running all drag long, job done). Evidence: `e2e/polka-site-perf.spec.ts` S1, S2 green locally.
- [x] 2. `frame-budget gates`: drag during Save website and during a publish upload, Finish sheet closed, zero LoAF by `PERF_BUDGETS`. Evidence: `e2e/polka-site-perf.spec.ts` gates green locally, 0 LoAF.
- [x] 3. Red proof: a 120 ms busy loop per progress message of each job fails its gate (numbers in the PR body; not committed). Evidence: `e2e/polka-site-perf.spec.ts` gates red, save 2 LoAF (worst 71.7 ms blocking), publish 6 LoAF (worst 76.7 ms).

## Manual test scenarios

N/A (no interface change).
