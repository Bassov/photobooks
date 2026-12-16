## Proposal

Roadmap: `docs/roadmap/P5/flaky-master-tags-t9.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- `src/polka/plan/PlanHost.tsx` (open PR #1291).
- `PERF_BUDGETS`, T9 thresholds, retries, timeouts.

### Delta / Risk

- Cause: `:not(:has())` in `FlatplanCell.css` restyled ~1600 elements per mounted row.
- Fix: an open menu is the cell's `data-menu`; locked by a unit test and e2e T6. Scrolling stays inside the
  whole book's scrollport.
