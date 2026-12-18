## Proposal

Roadmap: `docs/roadmap/P5/fv2-kit-shelf-split.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- Any behaviour, DOM, class, CSS or timing change of the shelf, the reader or the 3D book; bugs found go to the PR body.
- The lint wiring itself (`eslint.config.js` ignore, baseline): fv2-kit-lint.

### Delta / Risk

- No spec delta (`skip_specs: true`): pure refactor; the existing shelf unit tests and kit/site e2e specs lock behaviour, unchanged.
- Risk: closure state moved into a shared context object; a missed live read (state read at call time vs. captured) would change timing. Covered by keeping every read on the context object.
