# rd-masters-r73-edit-master

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r73-edit-master
Status: done

## Scope

- [ ] M235 (Designer parity rd-masters p2, round 73; hand-off 4.1, 4.2, 4.4; Spec 133, 171): on `master-tag` (every
      scenario) and `missing-files` / `Label in Design` and `Three digits, narrow cell` the tag menu's
      `Edit master A` opens master A (the band, the master inspector) as on `masters-row`; on the row `master-tag`
      shows, a click on a master's paper and Enter open it, and `New master` adds `C Untitled` and opens it with its
      name picked. `Done`, Esc and `Whole book` come back. Kit only (`uikit/next/src/masters/**`).
- [ ] M236: on `master-items` (scenarios with the Spread panel) the inspector's `Edit master` opens the spread's
      master; `Done` and Esc come back to this spread (pager `7–8 / 26`, the Spread panel), `Whole book` goes to the
      whole book. One new scenario, `Master opened from a spread`, shows it.
- [ ] Done when: `e2e/kit-next-masters-r73-edit-master.spec.ts` (1440 × 900, band paint check) and the existing
      masters and missing-files specs are green; the PR body lists every host of `TagMenu`/`TagDemo` `onEdit` and of
      `MasterSection` `onEdit` as fixed or left out with a reason.
- **Browser check:** kit `#/full/master-tag`, `#/full/missing-files?scenario=Label in Design`,
  `#/full/master-items?scenario=Master opened from a spread` at 1440 × 900.
