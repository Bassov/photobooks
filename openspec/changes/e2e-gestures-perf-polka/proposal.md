## Proposal

Task: e2e-gestures-perf-polka — Frame budgets of the table's gestures on Polka (scope / Done when / Perf SoT: `.cache/agent/task.md`).

### Scope out

- No product code: gates only; `PERF_BUDGETS`, old specs and shared fixtures stay as they are.
- Distribute (an old multi-select gate) has no Polka gesture yet.

### Delta / Risk

- Listener time is measured by wrapping `addEventListener` (new `e2e/fixtures/polkaGestureGate.ts`), since Polka has no `measureHandlerSync` labels.
- The spread turn costs ~42–45 ms of click script at 2× (kit table mount); borderline, listed under Gaps.
