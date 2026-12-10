## Proposal

Roadmap: `docs/roadmap/P5/demo-master-list.md` (scope / Done when / Browser SoT).

### Scope out

- Masters made or renamed in the Masters place after Design mounted (the list is read as Design opens).
- A master's grid typed in the Masters place: the panel keeps the sample grids of A and B.
- `InspectorDemo` (feature pages) keeps its own drawing of A.

### Delta / Risk

- UI: the select's happy path (A, B, None named), choosing B (A's items gone, B's grid), Whole book tag B, A again (items back) are locked by the new e2e; empty = `None` as before.
- Crosses the parallel lane `design/demo/DesignDemo.tsx` with a two-line change (the drawn spread follows the panel's master); called out in the PR body.
