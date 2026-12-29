## Implementation

- [ ] 1. Measure `checks` steps on recent green PR runs (before).
- [ ] 2. Split `checks.yml` into `fast`, `unit`, `build` and the aggregate `checks`.
- [ ] 3. Vitest `node` / `dom` projects via `scripts/vitest-environments.mjs`, with unit tests.
- [ ] 4. Trial tsgo and Oxlint: findings and time against `tsc -b` and ESLint.
- [ ] 5. Draft PR: a failing unit test, a type error, a lint error and a format error each turn `checks` red.

## Manual test scenarios

N/A (no interface change; CI evidence in the PR body).
