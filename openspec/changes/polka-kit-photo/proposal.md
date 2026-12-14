## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-photo.md` (scope / Done when / Browser / Perf SoT). Spec: rd-prod-w2 §3 K5.

### Scope out

- Door lines in `src/polka/kitBook.ts`: T1 holds the door to `BOOK_MODULES` in `scripts/check-polka-tree.mjs`
  (off limits, #1170 open); the needed lines go in the PR body.
- K6 (`LayoutsSheet`, `Making`); any product use of the parts.

### Delta / Risk

- No pixel change without the new props: the kit's carry passes the sample tone it read before.
