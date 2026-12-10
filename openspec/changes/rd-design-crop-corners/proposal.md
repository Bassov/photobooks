## Proposal

Roadmap: `docs/roadmap/P5/rd-design-crop-corners.md` (scope / Done when / Browser). UI ref: Designer spec
`rd-design-3` §2.2, §3.1–3.4, §4.

### Scope out

- Arrange's extent, corners, `PhotoBar` rounding and Undo step (B25).
- Prod `src/**`, `uikit/src/**`, `openspec/specs/` (kit only, no spec delta).

### Delta / Risk

- `MOVING`'s words change in Arrange too (shared constant, Spec 3.4): `kit-next-book-arrange-photo.spec.ts` pin moves.
- e2e locks: happy (PD10 corners, se drag → 173 %), limit (inwards stop at 132 %), Alt, PD11–PD13, `#/demo` entry.
