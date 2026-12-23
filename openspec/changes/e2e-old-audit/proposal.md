## Proposal

Task: e2e-old-audit — Audit of the other old specs: what has no twin on Polka (scope / Done when: `.cache/agent/task.md`; the audit table goes to the PR body).

### Scope out

- The old specs stay (task `polka-only` deletes them); no edit of any existing spec, fixture, `src/`, `uikit/`, `docs/`, `quality/`.
- Specs named by e2e-saving-polka, e2e-import-polka, e2e-print-polka, e2e-publish-polka are not audited here.

### Delta / Risk

- New e2e only: `e2e/polka-<area>-*.spec.ts` for the book-damaging gaps, one helper `e2e/fixtures/polkaAudit.ts`; each spec is shown red against a deliberate break in `src/` (reverted).
- A Polka behaviour bug found is listed under `Gaps`, not fixed.
