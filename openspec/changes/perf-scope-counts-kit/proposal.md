## Proposal

Task: perf-scope-counts-kit — The perf check also runs when only kit code changes (scope / Done when: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No budget, threshold, repeat count or scenario change; no edit under `uikit/`, `src/`, `e2e/`, `quality/gates.json`.
- No spec delta: only the CI path filter changes (`skip_specs`).

### Delta / Risk

- Kit-only files are a denylist (kit app entry/pages, `demo/`, `scenarios/`, `*Demo*`/`*Scenario*`). Anything else under `uikit/src/` counts, so a miss only runs the gate more often. A unit test walks the real `src/` import graph so the denylist never drops a file prod ships.
