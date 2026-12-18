# design-r107-master-back

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r107-master-back
Status: done

## Scope

- [x] **M317** (Designer parity rd-prod-w4 p1, Round 107): on a master's page (`Master A, left page`, a new master) the top bar's first button reads `Whole book` (kit `parent-spreads` "Master A" / "New master": 110 × 32.19), not `Books`; a press leaves the master's page for the whole book and stays in the book. `src/polka/editor/frame/Bar.tsx` took the back kind from the view alone, and a master opened from the whole book sits on the whole-book view. Each surface (whole book, spread, cover, endpaper, master's page) shows the kit's label.
- **Browser check:** e2e `e2e/polka-master-edit.spec.ts`: on a master's page the bar button reads `Whole book`, 110 wide ±2, a press keeps the book open.

## Done

The bar reads the master edit state: a master's page in Design shows `‹ Whole book`; a press leaves the master and goes to the whole book. Unit `Bar.test.tsx`, e2e `polka-master-edit.spec.ts` M317.
