## Implementation

- [x] 1. `scripts/e2e-related.mjs`: `sharedGround`, `scopeSpecs`, `shardCount`, `--scope` / `--full` / `--output` CLI; unit tests in `scripts/e2e-related.test.mjs` (`sharedGround`, `scopeSpecs`, `shardCount`, `main --scope` describes).
- [x] 2. `.github/workflows/integration.yml`: `e2e-scope` job, matrix from its shards, scoped pick / verify, empty-selection path; `schedule` + `workflow_dispatch`; concurrency by event.
- [x] 3. `docs/roadmap/RULES.md`: one line on where the full suite runs.

## Manual test scenarios

1. `--scope --range` replays on this diff and on a src-only, a uikit-only and a docs-only merged PR (table in the PR body).
2. The branch `workflow_dispatch` run of `integration` runs the full suite.
