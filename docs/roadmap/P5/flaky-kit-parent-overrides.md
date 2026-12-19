# flaky-kit-parent-overrides

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-kit-parent-overrides
Status: done

## Scope

- [ ] `e2e/kit-parent-overrides.spec.ts` › "override badge follows the fit rule and is never clipped" stops flaking (red on `main` runs 50447867075 and 50112888574: `want: 'full'`, `shown: 'icon'` right after the Width commit). Name the cause with evidence and fix the product or the test synchronisation. No retry, longer timeout, skip or looser assertion; the test still checks want == shown after the width change; `quality/gates.json` `e2e.flakySpecs` untouched.
- [ ] Every caller of the broken path is fixed or listed with a reason (prod `e2e/parent-overrides.spec.ts` uses the same badge).
- [ ] Acceptance: `pnpm exec playwright test e2e/kit-parent-overrides.spec.ts:<line> --repeat-each=30 --retries=0` 30/30 under the load that reproduced it; before/after numbers in the PR body.
- **Browser check:** e2e only: the spec is the check; no UI change.
