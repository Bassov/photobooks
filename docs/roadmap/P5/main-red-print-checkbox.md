# main-red-print-checkbox

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-print-checkbox
Status: done

## Scope

- [x] MAIN RED: `e2e/design-r30-print-checkbox.spec.ts` probes the bleed box before the Print dialog's Check answers. The dialog is centred; since #1346 (round 98 M294) the painter fixture's photos get ppi rows, so the dialog grows when the check lands and the box moves up to ~45 px, and the clip reads the dialog paper (227: 25 off 202, 85 off 142). The spec waits for `print-check` to leave `checking` before it probes; the checkbox paint is unchanged.
- **Done when:** `pnpm exec playwright test e2e/design-r30-print-checkbox.spec.ts --repeat-each=3` green; typecheck, lint, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** the e2e spec itself (pixel probes of the bleed box).
- **UI kit:** none (no paint change).
