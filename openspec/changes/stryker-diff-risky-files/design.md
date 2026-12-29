## Decisions

1. One list, `scripts/stryker-scope.mjs`: `RISKY` and `DAY_ONLY` entries (folder `…/` or file); longest match wins; no match is risky. A test fails when a top entry of `src/` is in neither list.
2. The rig's diff planner reads `stryker.config.mjs` `mutate`; under `STRYKER_PR_SCOPE=risky` (set by `stryker-diff.yml`) it becomes the `RISKY` includes plus the same `!` excludes. Nightly, the literal array and the ratchet are unchanged. Job name stays; a step writes one scope line to the summary.
3. `scripts/stryker-daily-finding.mjs`: Survived/NoCoverage in day-only files on lines blamed to commits since 2026-12-29, grouped by the `(#N)` PR. `stryker-full` keeps one open issue `Daily mutation finding` (create / edit / close when empty), with `issues: write` only.

## Touch-set & Test Plan

| File                                     | Why                                   |
| ---------------------------------------- | ------------------------------------- |
| `scripts/stryker-scope.mjs`              | the list, PR mutate, scope line       |
| `scripts/stryker-scope.test.mjs`         | unit                                  |
| `scripts/stryker-daily-finding.mjs`      | daily finding                         |
| `scripts/stryker-daily-finding.test.mjs` | unit                                  |
| `stryker.config.mjs`                     | gate config: PR narrowing under env   |
| `.github/workflows/stryker-diff.yml`     | gate workflow: env, scope line        |
| `.github/workflows/stryker-full.yml`     | gate workflow: history, finding issue |

- Reuse: rig planner and thresholds; `path.matchesGlob`.
- Tests: vitest unit; local `stryker:diff` with uncommitted probe edits.
