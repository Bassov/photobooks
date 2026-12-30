## Implementation

- [x] 1. `scripts/stryker-diff-summary.mjs`: ≤15 lines (score vs break, NoCoverage, ≤10 `file:line mutator status`, or the initial-run failure + hint); exits with `--gate-exit` (73c334b32).
- [x] 2. `scripts/stryker-diff-summary.test.mjs`: the 3 fixtures (passing report, survivors + NoCoverage, timed-out initial run) map to the exact lines (73c334b32).
- [x] 3. `package.json` `stryker:diff`: the gate's stdout goes to the log only, then the summary (73c334b32).
- [x] 4. `.github/workflows/stryker-diff.yml` "Mutation summary" runs the summary first (73c334b32).

## Manual test scenarios

1. A temporary no-op `if (entries.length > 1e9) entries.length = 0` in `src/core/omitKey.ts`, then `pnpm -s stryker:diff`: exit 1, the whole output was 5 lines: `stryker-diff: FAIL, exit 1 (full log: .cache/checks/stryker-diff.log)`, `score 50.00% < break 85 (detected 2, survived 2, NoCoverage 0)`, `NoCoverage 0 (allowed 0)`, `src/core/omitKey.ts:7 ConditionalExpression Survived`, `src/core/omitKey.ts:7 EqualityOperator Survived`. The range line `src/core/omitKey.ts:…` stayed in the log only. The edit was reverted (not committed). No screenshot (no UI).
