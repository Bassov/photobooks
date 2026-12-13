# ci-burn-in-time-cap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item ci-burn-in-time-cap
Status: done

## Scope

- [ ] `.github/workflows/integration.yml` `e2e-burn-in` "Resolve burn-in targets": replace the 10-spec cap with a time budget (`BURN_IN_BUDGET_S` ≈ 1500 s). Rank targets by changed lines (ties by path) and keep specs while `sum(spec seconds × count) ≤ budget`. Spec seconds = the sum of the spec's `file:line` entries in `.github/e2e-shard-durations.json`; a missing spec counts as the p90 spec time. At least 1 spec stays; if the top spec alone is over budget, the repeat count drops to fit (min 2), is logged, and becomes the job's `count` output and `burn-in-meta/count.txt`. Kept specs are logged with estimated seconds, plus the `dropped:` list. When everything fits (estimate ≤ budget), targets and count are as before. The logic lives in `scripts/e2e-burn-in-select.mjs` with a unit test.
- Seen 2026-12-13: #1073 (switch-root, 303 targets) burned in 10 specs × 10 on 1 worker; 808 of 1200 tests passed, none failed, then the step hit its 38-min `timeout-minutes` (run 49058425156, job 150904488721).
- **Done when:** on the #1073 targets (base `origin/main`) the selection's estimated total is ≤ 1500 s, with the kept list + estimate in the PR body; 3 small targets keep today's selection and count; actionlint shows nothing new on the changed lines; the PR body explains the budget with numbers from the durations file.
- **Browser check:** none (CI workflow only).
