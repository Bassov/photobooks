## Decisions

1. Extend `scripts/e2e-related.mjs` with `--scope`: shared ground in the changed files (`sharedGround`; categories in the roadmap item) → full; else changed specs ∪ `selectRelated` uncapped, flaky dropped. `--full` for non-PR events, `--range` for replays. Writes `full`, `count`, `total`, `shards`, `specs` to `$GITHUB_OUTPUT`.
2. Shards = ceil(selected ÷ full seconds × 16) from `.github/e2e-shard-durations.json`, clamped to 1…min(16, specs).
3. `integration.yml`: job `e2e-scope` feeds the `e2e` matrix and the pick / verify lists. Count 0: one `e2e (1/1)` shard skips browser and run steps and is green; `integration` skips merge / verify / coverage. The job is never skipped.
4. Full suite on `main`: `push`, daily `schedule`, `workflow_dispatch`, all in `integration.yml`. Not a new file: GitHub dispatches only workflows already on the default branch. Concurrency adds `event_name`.

## Touch-set & Test Plan

| File                                | Why                   |
| ----------------------------------- | --------------------- |
| `scripts/e2e-related.mjs`           | `--scope`             |
| `scripts/e2e-related.test.mjs`      | unit tests            |
| `.github/workflows/integration.yml` | gate config (3–4)     |
| `docs/roadmap/RULES.md`             | where full suite runs |

- Tests (unit): `sharedGround`; shared-ground diff → full; docs-only → 0 specs, one shard; changed + related selected, flaky dropped; shard scaling and clamp; `--full`.
