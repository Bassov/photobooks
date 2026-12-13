## Proposal

Roadmap: `docs/roadmap/P5/craft-flag-stores-b.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- `src/editor/flagStore.ts` and its test (use only); part 3 modules.
- No caller / test change; no spec delta.

### Delta / Risk

- Gallery remove notifies on every request / confirm (`equals: () => false`).
- `cropMode` keeps `export function` (a test spies its namespace) and its book-store exit.
