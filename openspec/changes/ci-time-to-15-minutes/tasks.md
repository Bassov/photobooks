## Implementation

- [x] 1. Measure `checks` steps on recent green PR runs (before): runs https://github.com/Bassov/photobooks/actions/runs/52503951901 and 5 more of 29 Dec, table in the PR body.
- [x] 2. Split `checks.yml` into `fast`, `unit`, `build` and the aggregate `checks` (`.github/workflows/checks.yml`, commits 461f34ce, c1c5146b).
- [x] 3. Vitest `node` / `dom` projects via `scripts/vitest-environments.mjs`; tests `scripts/vitest-environments.test.mjs` (892 files, 11836 tests pass as before; commit 461f34ce).
- [x] 4. Trial tsgo and Oxlint (commit c1c5146b records it here): tsgo same findings, 5.5 s vs 31 s (needs a dependency → Follow-ups); Oxlint does not find the same (no `no-restricted-syntax`, no local plugin, partial type-aware) → ESLint stays. Numbers in the PR body.
- [ ] 5. Draft PR: a failing unit test turns `checks` red; type, lint and format errors cannot be pushed past the hooks without `--no-verify` → Follow-ups.

## Manual test scenarios

N/A (no interface change; CI evidence in the PR body).
