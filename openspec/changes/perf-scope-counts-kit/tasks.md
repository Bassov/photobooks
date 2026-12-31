## Implementation

- [x] 1. `SCOPE_PATTERNS` counts non-test `uikit/src/` files; `KIT_ONLY` keeps the kit's demo/pages files out (`scripts/perf-lane.mjs`, c54b4f5d2).
- [x] 2. Unit cases: a TrayTiles-only diff is in scope, kit test-only and demo-only diffs are not, and every kit file reached from non-test `src/` is in scope (`scripts/perf-lane.test.mjs`; the in-scope cases fail on main's `perf-lane.mjs`).
- [x] 3. `.github/workflows/perf.yml` header comment and "not in scope" message name `uikit/src` (c54b4f5d2).

## Manual test scenarios

N/A: no UI. CI path filter only; the git-repo cases in `scripts/perf-lane.test.mjs` run `node scripts/perf-lane.mjs scope` on real diffs.
