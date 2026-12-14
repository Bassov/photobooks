## Proposal

Roadmap: `docs/roadmap/P5/polka-cover-designs.md` (scope / Done when SoT); Spec `rd-prod-w5` §4 P35a.

### Scope out

- Any UI (P35b) and the cover PDF (`src/core/pdf/**`, P35p): the PDF keeps today's spine `…` rule until P35p.
- The kit's per-design title face (`designFont`): D9, the book's face only. No interface size (D8 override).

### Delta / Risk

- One optional schema field; a book without it parses and serializes unchanged (R4), so old files and the old
  tree see no change.
