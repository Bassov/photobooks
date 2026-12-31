## Decisions

1. The largest measured cost is the longest shard (median 19.8 min against an 8.3 min mean over 30 green PRs): `.github/e2e-shard-durations.json` records 9 of 488 spec files, so shards balance by test count, and `kit-next-demo-walk-every-control.spec.ts` (~9.5 min, every test on one line) cannot be split by location. Fix the plan, not the runners.
2. Shards run from a Playwright `--test-list` (Playwright 1.66): one line per whole file, one line per test of a `SPLIT_BY_TEST` file (reader-gl specs + the #/demo walk; no serial describes). Tests a line cannot name (`›` in a title, a title path that begins another's) keep their file whole on one shard, which skips the file's tests named elsewhere via `--test-list-invert`.
3. Weights: a location's seconds spread over its tests; an unrecorded location weighs its file's seconds per test, then the global mean.
4. Durations now: fitted from 191 past shard timings (file lists + Playwright's own time from 17 run logs; no artifacts). Afterwards: the `integration` job prints planned vs measured per shard and `e2e-duration` lines; `record --log` merges them (records of deleted spec files are dropped).
5. Not done (measured, PR body): one shared build (~1 min a shard, parallel already, saves no wall time), runner wait (account job limit), `perf` (3 serial runs).

## Touch-set & Test Plan

| File                                | Why                                                |
| ----------------------------------- | -------------------------------------------------- |
| `scripts/e2e-shard.mjs`             | test-list units, weights, `plan`, merging `record` |
| `scripts/e2e-shard.test.mjs`        | unit tests of the above                            |
| `.github/workflows/integration.yml` | shards run `--test-list`; report-only plan step    |
| `.github/e2e-shard-durations.json`  | fitted durations                                   |

- Reuse: `assignShards`, `verify`, `secondsPerLocation` unchanged.
- Tests: unit (every listed test on exactly one shard, as Playwright matches lines); local `--list --test-list` of all 16 shards = 3200 of 3200 tests once; this PR's own CI (full suite: the diff is shared ground).
