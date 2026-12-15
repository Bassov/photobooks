# polka-kit-master-paper

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-master-paper
Status: done

## Scope

`[prep]` KM2 of `rd-prod-w4` (spec §3 KM2 row and the Done line under the table; §9 lanes table; lane
`kit-masters`). Merged before it: KM1 (`masters/types.ts`, `words.ts`, `CarriedMaster/useMasterCarry.ts`). KM0's
door lines (`MasterPaper`, `MastersRow`, `CarriedMaster`) are not in this item. No pixel or text change: every kit
page and scenario paints and reads as today; no baseline renewed. Only
`uikit/src/masters/{MasterPaper,MastersRow,CarriedMaster}/**`, the masters demo files that pass the new props, and
their unit tests. Off limits: `src/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`uikit/src/{design,book,settings,shelf,ui,frame,finish}/**`, `uikit/scripts/qa.mjs`. D8: no interface-size checks;
D9: no Cyrillic gaps raised.

- [x] `MasterPaper.tsx`: `spreadMm`, the grid and the numbers switch come by value (props), plus an optional slot
      `paper?: ReactNode` drawn in place of its own texts. The kit passes none; the `#` chips and `GridUnder` stay
      the part's own.
- [x] `MastersRow.tsx`: optional `paper?: (master, width) => ReactNode` handed to each cell; `usedOn`,
      `nextLetter`, `cellName` stay where they are.
- [x] `CarriedMaster.tsx`: the same `paper` slot.
- [x] Demo callers pass today's values so nothing changes on screen; no demo, scenario or sample import left in the
      three part files.
- **Browser check:** none beyond the kit masters e2e below (no pixel or text change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Unit tests for the `paper` slot of all three parts: given → drawn instead of the texts, chips and grid still
  there; absent → today's texts.
- Kit masters e2e that `git grep -l` in `e2e/` finds for the changed files pass unedited.
- `pnpm uikit:build && pnpm uikit:qa:quick` green; PR body lists each Spec KM2 line and how it is met.
