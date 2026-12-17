## Proposal

Roadmap: `docs/roadmap/P5/polka-whole-book-ends.md` (scope / Done when / Browser SoT); acceptance also Designer spec
rd-prod-w2-1 §3.6, §4, §6 (P11d); UI ref kit `uikit#/feature/single-pages`.

### Scope out

- Kit parts (`uikit/**`), engine ops (`src/core/**`): an op gap goes in the PR body.

### Delta / Risk

- e2e locks the empty half (no pointer), the happy path (half paper, ring, row) and the interact path (an end says its sentence and does not move; Delete on page 1 toasts with Undo).
- Risk: the pair width was measured on the first spread cell, now a half page: measure a pair cell.
