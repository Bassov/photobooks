## Proposal

Roadmap: `docs/roadmap/P5/fv2-e2e-scope.md` (scope / Done when SoT).

### Scope out

- Rig `e2e-changed`, burn-in, `e2e-flaky`, `perf.yml`: unchanged.
- `codecov.yml`: unchanged; a scoped PR uploads scoped e2e coverage.

### Delta / Risk

- Gate change: a PR skips specs no signal relates to; those regressions surface on `main`. Shared ground runs the full suite.
