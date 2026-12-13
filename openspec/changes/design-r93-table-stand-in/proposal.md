## Proposal

Roadmap: `docs/roadmap/P5/design-r93-table-stand-in.md` (scope / Done when / Browser SoT); Studio switch-accept C3.

### Scope out

- Product `src/**`, registries, `uikit/src/ui/**`, `styles/**`; book/, cover/, design/ components (imported only).
- The making's pace (M281): `MakingDemo` changes only its stand-in lines.

### Delta / Risk

- e2e observables: all 68 scenarios show a real stage on the table, painted (empty state N/A: none is left);
  Design's camera works on the real spread; Arrange's spread stands still; Back opens the whole book.
- Camera pins move to Design's spread. No scrollport touched; no page-level scroll.
