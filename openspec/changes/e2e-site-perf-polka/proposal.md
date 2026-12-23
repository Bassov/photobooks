## Proposal

Task: e2e-site-perf-polka — Dragging stays smooth while a website is saved or published on Polka (scope / Done when / Perf SoT: `.cache/agent/task.md`).

### Scope out

- The old `static-export` / `in-app-publish` gates stay until `polka-only` deletes them.
- No `PERF_BUDGETS`, playwright config or `src/` change (a large real long frame goes to Gaps).

### Delta / Risk

- New `e2e/polka-site-perf.spec.ts`: a page-side gate on the `site-export.worker` / `publish.worker` messages, released from a page task during the drag; the final message waits until the drag ends.
- Publish's main-thread `prepare` runs before the window opens (the gate first sees a worker message).
