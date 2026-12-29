## Proposal

Task: big-folder-gate — A check with 8,333 photos keeps the editor quick for good (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Product fixes for the limits the scenario finds broken: the per-frame book store flush and the render it causes during the read (`src/editor/bookStore.ts`, the tray) are a next item, not small.
- The thumb-warm-slice five CI runs: they follow #1559.

### Delta / Risk

- A new perf-lane scenario, red on today's main by its own limits (never raised); CI perf time grows by up to ~9 min a run (time-boxed read).
