# polka-kit-master-items

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-master-items

## Scope

`[prep]` KM4 of `rd-prod-w4` (spec §3 KM4 row and the Done line under the table; §9 lanes table; lane
`kit-masters`). Merged before it: KD6 (#1224), KD5 (#1223), KM1 (#1219). KM0 (`src/polka/kitMasters.ts`) is not on
main, so the Spec's `kitMasters.ts` line `ChangedPanel` is KM0's. No pixel or text change: every kit page and
scenario paints and reads as today; no baseline renewed. Off limits: `uikit/src/masters/{MasterPaper,MastersRow,CarriedMaster}/**`,
`masters/demo/{TagDemo.tsx,masters.ts}`, `uikit/src/{book,shelf,frame,settings,finish}/**`, `src/polka/**` but
`kitDesign.ts`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, `e2e/**`. D8: no interface-size
checks; D9: no Cyrillic gaps raised.

- [ ] `design/MasterItem/MasterItem.tsx`: prop `words?: false` draws the box, the dashed line, the tag and the lines
      without the item's words, for a host that paints them; `MasterItemData` from `design/types` (moved from
      `design/demo/spreads.ts`, which re-exports it); `design/MasterItem/live.ts` takes the type's new path.
- [ ] New `design/Inspector/master.ts`: `MasterChoice`, `MasterChange`, `masterWord` moved from
      `design/demo/spreadPanel.ts` (which re-exports them); `design/Inspector/MasterSection.tsx` imports from it.
- [ ] New `masters/ChangedPanel/ChangedPanel.tsx`: the drawn part of `masters/demo/ChangedPanel.tsx` by props (header
      words, the text's values, the frame's values, the switch); the demo's file becomes its wrapper.
- [ ] `src/polka/kitDesign.ts`: door lines `MasterItem`, `MasterItem/live`, `Inspector/MasterSection`,
      `Inspector/master` (and `scripts/check-polka-tree.mjs` design block for them).
- [ ] Unit tests: `words={false}` and default; `masterWord`; ChangedPanel by props.
- **Browser check:** none beyond the kit masters / design e2e below (no pixel or text change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- The unit tests above.
- `git grep -n "demo/" uikit/src/design/Inspector/MasterSection.tsx uikit/src/design/MasterItem uikit/src/masters/ChangedPanel`
  finds nothing.
- Kit masters / design e2e that `git grep -l` in `e2e/` finds for the changed files pass unedited.
- `pnpm uikit:build` green; PR body lists each Spec KM4 line and how it is met.
