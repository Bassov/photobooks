# flaky-kit-parent-overrides

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item flaky-kit-parent-overrides
Status: done

## Scope

- [x] `e2e/kit-parent-overrides.spec.ts` › "override badge follows the fit rule and is never clipped" stops flaking (red on `main` runs 50447867075 and 50112888574: `want: 'full'`, `shown: 'icon'` right after the Width commit). Name the cause with evidence and fix the product or the test synchronisation. No retry, longer timeout, skip or looser assertion; the test still checks want == shown after the width change; `quality/gates.json` `e2e.flakySpecs` untouched.
- [x] Every caller of the broken path is fixed or listed with a reason (prod `e2e/parent-overrides.spec.ts` uses the same badge).
- [x] Acceptance: `pnpm exec playwright test e2e/kit-parent-overrides.spec.ts:<line> --repeat-each=30 --retries=0` 30/30 under the load that reproduced it; before/after numbers in the PR body.
- **Browser check:** e2e only: the spec is the check; no UI change.

## Done

Cause: the kit's reduced-motion `* { transition-duration: 0.01ms }` turns the Width (and zoom) commit into a
CSSTransition on the copy's `width`, which keeps the old box until the next animation frame while `data-fit` is
already new. `badgeState` now waits until the copy has no running animations, then reads once. With a CDP
`Animation.setPlaybackRate` of 0.00005 after setup: before 29/30 failed (CI signature), after 30/30; plain
`--repeat-each=30 --workers=8` 30/30. Prod `e2e/parent-overrides.spec.ts` is unaffected (retrying
`toHaveAttribute`, no global transition rule).
