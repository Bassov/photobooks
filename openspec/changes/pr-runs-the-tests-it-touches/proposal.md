## Proposal

Task: `.cache/agent/task.md`. `skip_specs: true` (scripts / CI only).

### Scope out

- No product code, spec, `quality/gates.json`, `e2e/flaky.json` or Playwright config edit.
- Local `test:e2e:changed:quiet` keeps its capped hunk ranking.

### Delta / Risk

- PR e2e scope grows (product PRs: 0–21 → ~100–400 of 689 specs); minutes in the PR body.
- Scope and burn-in matrix ship together: the task's Done when needs both.
