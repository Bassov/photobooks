## Proposal

Task: e2e-saving-polka — Saving and library specs on Polka (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Deleting the old specs (task `polka-only`); shared `e2e/fixtures/**`, `quality/**`, config.
- Old-look-only specs get a "dropped, why" row, no Polka spec.

### Delta / Risk

- Tests only: new `e2e/polka-saving-*.spec.ts`, additions to `polka-start-first-run` F7 and `polka-design-copy-draw` F9; no `src/` change unless a small product gap shows up (named in the PR body).
