## Proposal

Roadmap: `docs/roadmap/P5/polka-endpapers.md`. UI ref `uikit#/feature/endpapers`.

### Scope out

- `plan/PlanHost.tsx` cell line, Must N4, the pager's walk → P36b `polka-cover-pager`.
- Door lines, `check-polka-tree.mjs`, `uikit/**`, `src/core/**`, `state/replace.ts`: gaps in the PR body.

### Delta / Risk

- No product path opens the screen before P36b: e2e is `test.fixme`; component tests lock plain, photo, drop, crop,
  Remove, switch.
- No scrollport: the sheet fills the table.
