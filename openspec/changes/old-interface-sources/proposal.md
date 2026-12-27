## Proposal

Task: old-interface-sources — Delete the old interface sources and their unit tests (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- `kit-archive-src` lines of `knip.json`, `eslint.config.js`, `tsconfig.e2e.json`, `.prettierignore` and `e2e/fixtures/kit-archive-src/**` (lane `old-kit-archive-slim`).
- Files of held PRs #1490 / #1488 (import lines only, named in the PR body).
- Pending cores named as knip entries for later items (hosting machines, finish test API, shelf model, plan core) stay.

### Delta / Risk

- No behaviour change: only files outside the import closure of the real entries go; a test of kept logic moves with it.
