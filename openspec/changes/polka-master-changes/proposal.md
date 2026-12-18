## Proposal

Roadmap: `docs/roadmap/P5/polka-master-changes.md`.

### Scope out

- The old editor's `Changed from` list (`src/editor/parentChanges.ts`): untouched.
- No guide-row line change; no spec delta (`skip_specs`, as P33a / P33c).

### Delta / Risk

- e2e locks empty (tag `0`), happy (rows by kind/order, tag count = rows), interact (row reset + focus, hover line,
  Reset to master + Undo).
- A copy whose master item is gone stays listed and counted.
