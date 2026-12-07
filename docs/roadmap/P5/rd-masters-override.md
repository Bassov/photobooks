# rd-masters-override

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-override
Status: done

## Scope

Redesign stage `rd-masters`, item M13 (Designer spec `rd-masters` 3, 4.5, 5, 6, 7 and `rd-masters-1` 4.6, 5, 6; hand-off `rd-masters.md` 4.5, Studio `06e`, `49`; phase K, new kit tree `uikit/next/` only). A master's item changed on this spread: selected as the spread's own, its tag spelled out, its panel and its menu. MI05–MI07.

- [ ] `design/MasterItem`: a changed item keeps its dashed line; while it is selected its tag reads `changed from master A` (134 × 17, ink, ring 1 px ink 60 %), 8 px further from the item than at rest (19.1 px), same side, centred on the item's middle line; at rest it looks as any item from the master
- [ ] `masters/ItemMenu`: `kind="changed"`: `Edit text` `Enter`, rule, `Reset to master`, `Hide on this spread`, 214 × 107
- [ ] `masters/demo/ItemDemo.tsx`: Override selects the item: the 2 px line and the four handles of `rd-masters-1` (`sides` / `corners` under 48 px) over the dashed line; the sentence `This running head is the spread’s own now. Master A no longer changes it` once a kind; the changed item's panel (header `Text`, `Page 8, changed from master A`; Text ends with the links `Reset to master` and `Hide on this spread`, 16 px apart; `Frame` 185: X, Y, W, H, `Angle`, `Lock`, no `Style`, no `Order`); a right click on it opens the changed menu; Del hides with the toast; `Reset to master` puts the master's back and lets go of the selection
- [ ] `masters/scenarios/master-items/`: `Changed on this spread` (160 %), `Changed item's menu`, `Changed item at rest`
- [ ] `e2e/kit-next-masters-override.spec.ts`: MI05 at Fit and 130 %, MI06, MI07 at 1440 × 900, ≤ 0.5 px; the tag, line and handles over the dashed line checked by paint
- **Browser check:** kit `#/full/master-items?scenario=Changed on this spread` at 1440 × 900: the right running head of pages 7–8 selected with four handles outside its line, the tag `changed from master A`, the changed panel; a right click shows the four-row menu; Del hides it with the toast
- **Done when:** the e2e above passes; other `kit-next-masters-*`, `kit-next-pages`, `kit-next-index` and `kit-next-design-*` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `design/Inspector/**`, `design/demo/**`, `design/DesignSurface/**`, `design/Handles/**`, M10's `masters/demo/{EditDemo,state,masters,masterOps}.ts*`, `masters/{EditBand,MasterSurface,MasterInspector,MastersRow}/**`, the old kit tree (`uikit/src/**`), `src/**`, `openspec/`; no interface size (`?ui=`, `--ui-scale`); no loosened tolerance; not M14 (the changes list), not M10/M11
- **UI kit:** `uikit/next` `#/feature/master-items`
