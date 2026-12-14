## Proposal

Roadmap: `docs/roadmap/P5/polka-design-door.md` (scope / Done when / Browser / Perf SoT). Designer Spec `rd-prod-w3` §3 KD0.

### Scope out

- Any `uikit/**` edit; KD1–KD6 door lines (each KD item adds what it closes).
- Door lines of open PRs #1176, #1181, #1182 (added by whoever lands after them).

### Delta / Risk

- No spec delta (`skip_specs`): tooling and an unused door; no runtime behavior, no UI.
- Risk: the app's strict `tsc` checks the door's kit closure; the three modules must pass it.
