## Implementation

- [x] 1. `package.json` `stryker:diff` sets `STRYKER_PR_SCOPE=risky`, so a local B run plans the same files as CI `stryker-diff` (planner lists on one diff in the PR body). Commit 0dbdc894.
- [x] 2. `docs/agent-loop.md` B row names the risky scope and `scripts/stryker-scope.mjs`. Commit 0dbdc894.
- [x] 3. Rig PR (`Bassov/ts-agent-rig`, v0.2.31): `report-section-pack` `reason` input → `pack --reason`; a skipped section shows it (`src/ci-report-comment.test.mjs`).
- [x] 4. `.github/workflows/stryker-diff.yml`: the `Risky files` step outputs its scope line; `report-section-pack` pinned to the rig PR head sha with `reason: ${{ steps.scope.outputs.line }}`. Commit 0dbdc894; rig https://github.com/Bassov/ts-agent-rig/pull/22.

## Manual test scenarios

N/A (no UI). Planner run on `5cbadcf2..HEAD`: with `STRYKER_PR_SCOPE=risky` 6 files, the same 6 as `node scripts/stryker-scope.mjs 5cbadcf2`; without it 16. Packer smoke: `pack --reason "<scope line>"` with no report wrote `{"kind":"skipped","reason":"<scope line>"}`.
