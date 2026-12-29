## Proposal

Task: flaky-proven-goes-to-list — A proven flaky test becomes a list entry and a task by itself (scope / Done when: `.cache/agent/task.md`).

### Scope out

- Code lives in the rig (Bassov/ts-agent-rig#20, v0.2.29); the `package.json` pin bump waits for its release.
- No `.github/workflows/*`, `scripts/e2e-*.mjs`, `quality/gates.json`, `e2e/flaky.json`, `src/**`, `uikit/**`.

### Delta / Risk

- `docs/agent-loop.md` stage 12 names the pre-push repeat (16, measured) and what to do when it stops the finish.
