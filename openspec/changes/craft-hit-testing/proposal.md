## Proposal

Roadmap: `docs/roadmap/P5/craft-hit-testing.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- See the roadmap `Out` line; follow-ups in the PR body.

### Delta / Risk

- Refactor, no spec delta. If DOM and store disagree (stale render), the store wins.
- The `onDown` ladder order stays; only its inputs change.
