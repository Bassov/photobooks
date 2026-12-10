# demo-master-preview-twice

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-master-preview-twice
Status: done

## Scope

- [ ] An open master in `#/demo` (Masters › a master) opens ONE Preview layer on the bar's Preview: the walk's
      Preview host (#1013) nested in the place's host (#1007) no longer both open; the host nearest the button opens.
- [ ] The mode switch's Arrange on an open master leaves for the first spread that takes the master, in Arrange (the
      whole book when none does), as the master's own bar has it (#1013); Arrange on Masters stays the whole book (#1007).
- **Done when:** `e2e/kit-next-demo-fix-cover-master-bar.spec.ts` (master Preview, master Arrange) and
  `e2e/kit-next-demo-fix-walk-joins.spec.ts` (master edited) pass 10× each; exactly one `dialog[name=Preview]` on a
  master.
- **Browser check:** `#/demo?scenario=Masters`, open master A, press Preview: one layer; Esc; press Arrange: the
  spread in Arrange.
