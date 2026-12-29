## Implementation

- [x] 1. Count the last four weeks' PR survivors outside the list (PR body); stop and report if any that mattered stays outside. Evidence: 780 PRs, 1578 survivors at merge; the data-touching files outside the first list moved into `RISKY` (commit d8b28325, `scripts/stryker-scope.mjs`).
- [x] 2. Tests, then `scripts/stryker-scope.mjs` and the `stryker.config.mjs` narrowing under `STRYKER_PR_SCOPE=risky`. Evidence: `scripts/stryker-scope.test.mjs`.
- [x] 3. `stryker-diff.yml`: PR scope env and the scope line in the step summary. Evidence: `scripts/stryker-scope.test.mjs` (`scopeLine`, `main`), commit d8b28325.
- [x] 4. Tests, then `scripts/stryker-daily-finding.mjs` and the `stryker-full.yml` finding step. Evidence: `scripts/stryker-daily-finding.test.mjs`.

## Manual test scenarios

1. N/A (no interface change). Local `STRYKER_PR_SCOPE=risky pnpm stryker:diff`, uncommitted probes: a day-only edit (`src/editor/isTypingTarget.ts`) printed `OK stryker-diff (0.1s)` and the "no risky file changed" line; a risky edit (`src/core/omitKey.ts`, redundant `name.length >= 0`) gave 8 killed, 2 survived on that line (80 % < break 85), exit 1.
2. This PR (no `src/` change): CI `stryker-diff` passes with the "no risky file changed" line.
3. Daily finding: unit tests (`scripts/stryker-daily-finding.test.mjs`); first nightly run after merge.
