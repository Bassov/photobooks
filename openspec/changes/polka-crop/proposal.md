## Proposal

Roadmap: `docs/roadmap/P5/polka-crop.md` (scope / Done when / Browser; UI ref `uikit#/feature/crop-in-frame`).

### Scope out

- Turned frames' lines, corners and bar (P21); Fit frames get no corners (no Design yet).
- Opening `PhotoInFrame` / `PhotoExtent` through `kitBook.ts` (T6: `paperSrc` reaches `sample/photos`).

### Delta / Risk

- No spec delta: new-tree behaviour, old tree frozen. Observables e2e locks: none picked (no ring), picked photo
  (ring, pale photo, line, corners painted), drag / corner / wheel each one `Crop photo` step.
