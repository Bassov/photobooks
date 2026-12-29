## Implementation

- [ ] 1. Count the last four weeks' PR survivors outside the list (PR body); stop and report if any that mattered stays outside.
- [ ] 2. Tests, then `scripts/stryker-scope.mjs` and the `stryker.config.mjs` narrowing under `STRYKER_PR_SCOPE=risky`.
- [ ] 3. `stryker-diff.yml`: PR scope env and the scope line in the step summary.
- [ ] 4. Tests, then `scripts/stryker-daily-finding.mjs` and the `stryker-full.yml` finding step.

## Manual test scenarios

1. N/A (no interface change). Local `STRYKER_PR_SCOPE=risky pnpm stryker:diff`: an uncommitted day-only edit skips; a risky edit leaving a survivor fails.
2. This PR (no `src/` change): CI `stryker-diff` passes with the "no risky file changed" line.
3. Daily finding: unit tests (`scripts/stryker-daily-finding.test.mjs`); first nightly run after merge.
