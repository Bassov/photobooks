## Proposal

Task: e2e-rest-polka — Accessibility and the remaining behaviour of the old specs on Polka (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Frame-budget / LoAF gates and the photo pipeline (sibling items e2e-gestures-perf-polka, e2e-photos-perf-polka).
- Edits to existing specs, `e2e/fixtures/**`, `quality/**`, docs, `openspec/specs/**`.

### Delta / Risk

- New `e2e/polka-a11y*.spec.ts` and `e2e/polka-rest-*.spec.ts` with spec-local helpers; no spec delta. A small product fault found on the way is fixed in `src/polka/**`, a larger one goes to the PR body's Gaps.
