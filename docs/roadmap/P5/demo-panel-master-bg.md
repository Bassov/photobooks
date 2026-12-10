# demo-panel-master-bg

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-panel-master-bg
Status: done

## Scope

- [ ] Kit `#/demo` › Design, nothing selected: `Edit master` in the panel's Master section opens the spread's master on the table (master inspector / heading shown), reusing `masters/demo/OpenFromSpread.tsx`.
- [ ] Kit `#/demo` › Design, nothing selected: the `Background` swatches (Cream / Light grey / Grey / Charcoal / Black) paint the spread's paper; no visual change when no background is set.
- [ ] New `e2e/kit-next-demo-fix-panel-master-bg.spec.ts` (< 200 lines, 1440×900): `Edit master` shows the master being edited; `Charcoal` then `Cream` turn a bare paper pixel (clipped `locator.screenshot()`) dark then light. Unit test for any new logic.
- **Browser check:** `#/demo` › Design at 1440×900, nothing selected: press `Edit master` (master inspector shows), back, press `Charcoal` (paper dark), `Cream` (paper light).
