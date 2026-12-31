## Proposal

Task: integration-in-15-minutes — A PR's browser tests end within 15 minutes, with the same tests (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- What a PR runs: `scripts/e2e-related.mjs` selection, burn-in counts, retries, timeouts, runners, `quality/gates.json`, `e2e/flaky.json`.
- `perf.yml` (its 3 serial frame-budget runs, ~17.6 min median, are what is left; numbers go to the Owner).

### Delta / Risk

- The shard plan changes how tests are split (Playwright test lists, fresh durations), not which tests run; the `integration` job's `verify` step still fails a run that drops or doubles a listed file's test.
