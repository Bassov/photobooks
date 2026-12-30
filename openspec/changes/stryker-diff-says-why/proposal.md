## Proposal

Task: stryker-diff-says-why — a local and CI stryker-diff run ends with the score, the survivors by line and any initial-run failure (scope / Done when: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No change to the rig gate, its thresholds (break 85, 0 NoCoverage), the scope (`STRYKER_PR_SCOPE=risky`) or the required check.
- No `src/` change; no spec delta (process tooling only).

### Delta / Risk

- The summary only reads the report and the log; it exits with the gate's code, even if it breaks itself.
- Locally `pnpm stryker:diff` first deletes `reports/mutation/mutation.json`, so a report left from an earlier run is never summarised.
