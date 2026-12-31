## Implementation

- [x] 1. Measure the last 30 green PRs (runner wait, setup, longest vs mean shard, burn-in, last need) — table in the PR body; commit c518a1af5.
- [x] 2. Shard plan by Playwright test list with per-test units for split files and a skip list for unnameable tests — `scripts/e2e-shard.test.mjs` (shardUnits, planShards); commits c518a1af5, 106b296c3.
- [x] 3. Weights fall back to the file's seconds per test; `record` merges and drops deleted files; `plan` prints planned vs measured — `scripts/e2e-shard.test.mjs` (mergeDurations, main record/plan); commit c518a1af5.
- [x] 4. Fresh durations fitted from past shard timings (`.github/e2e-shard-durations.json`) — commit c518a1af5.
- [x] 5. `integration.yml`: shards run `--test-list` / `--test-list-invert`; report-only plan step — commit c518a1af5.
- [x] 6. Same specs for five past PRs, before/after — PR body table; commit c518a1af5.

## Manual test scenarios

N/A (CI only, no product change). Local proof: `playwright test --list --test-list` over all 16 picked shards lists 3200 of 3200 tests, each once.
