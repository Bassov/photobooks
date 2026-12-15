## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-shelf-site-strict.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- Door lines in `src/shelf/kit.ts` and `kit.test.ts` (KH8b).
- `uikit/src/book/SpreadPaper/paperTone.ts` → `cover/demo/tone` (#1208 / KH8b).

### Delta / Risk

- Type-only: indexed reads get local guards or tuple types; optional option props that callers pass as possibly `undefined` widen to `?: T | undefined` (every reader destructures or checks `=== undefined`). No spec delta (`skip_specs`).
- Risk: a guard that changes a runtime path; held by the site unit tests and the kit shelf e2e specs unedited.
