## Implementation

- [x] 1. `playwright.config.ts`: `expect.toHaveScreenshot` defaults (animations off, caret hidden, CSS scale, no pixel budget). Evidence: `e2e/polka-screen-pictures.spec.ts::the comparison sees`.
- [x] 2. `e2e/polka-screen-pictures.spec.ts`: the still screens, each compared with its stored picture. Evidence: `e2e/polka-screen-pictures.spec.ts::still screens` (20 repeats green).
- [x] 3. The same spec: a 4 px toolbar shift and a hidden toolbar icon each fail the comparison. Evidence: `e2e/polka-screen-pictures.spec.ts::the comparison sees › a 4 px shift of the toolbar`, `› a missing toolbar icon`.
- [x] 4. Stored pictures made (15 incl. the Layouts sheet, one density); size in the PR body. Evidence: `e2e/polka-screen-pictures.spec.ts-snapshots/`.
- [x] 5. `.github/workflows/integration.yml`: the spec runs in every scoped e2e run. Evidence: commit 0836f5fd ("Pick shard spec files" step).
- [x] 6. `quality/review-checklist.md`: the one-line `pictures` rule. Evidence: commit 0836f5fd (row `pictures`).

## Manual test scenarios

N/A (no interface change). Stability: the spec 20 times on unchanged code, 120 passed.
