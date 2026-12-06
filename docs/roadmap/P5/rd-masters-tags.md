# rd-masters-tags

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-tags
Status: done

## Scope

Redesign program stage `rd-masters`, item M1 (Owner 2026-12-05): a spread's master tag in the whole book in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.2 and 4.3 (accepted `09` without the menu) and the Designer spec `rd-masters` (§2 tree, §3 `MasterTagButton` and `Flatplan` in Design, §5 the `masters` screen, §6 M1, §7 M1), with rd-cover-3 4.10.4 (the tag is the last thing of `.pk-fp-end`). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). Tag states and its menu are M6; the Masters row is M2; the label's fold is M7.

- [x] `masters/demo/`: the sample book's masters (`A Default` on 11 spreads, `B Chapter opener` on pages 1–2), which spread takes which, `None` on pages 15–16; the demo's state
- [x] `masters/scenarios.ts` (`import.meta.glob`) and TG01 `Tags in the whole book` (`masters/scenarios/master-tag/`); `pages/rd-masters.ts` rewritten: screen `masters` "Masters" with the four features (`masters-row`, `parent-spreads`, `master-tag`, `master-items`) and all their scenario names, `built` = `hasScenarios(slug)`
- [x] `MasterTagButton` at rest: 18 tall, min 20 wide, padding 0 5, radius 4, mono 500 11; a letter ink on `--surface`, inset 1 px ink 26 %; `None` 38 wide, `--ink-2`, no ground, inset 1 px `--hair`
- [x] `Flatplan` / `FlatplanCell` `mode="design"`: 12 px above the grid, row gap 16, the tag as the last thing of `.pk-fp-end` (its right edge 1 px inside the cell, 3 px under the row's top); no tag on the Cover, endpapers and back; Arrange (the default) unchanged, no tag
- [x] `e2e/kit-next-masters-tags.spec.ts`
- **Browser check:** `/uikit/next/#/full/master-tag?scenario=Tags%20in%20the%20whole%20book` at 1440 × 900: every spread's label ends with its tag (`B` on 1–2, `None` on 15–16, `A` elsewhere); the Cover, endpapers and back have none; the Arrange pages of rd-book show no tag
- **Done when:** `e2e/kit-next-masters-tags.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): 12 letter tags 20 × 18, right edge 1 px inside the cell, 3 px under the row's top; `None` 38 wide on pages 15–16, `--ink-2`, `--hair` edge; no tag on Cover, endpapers, back; grid row gap 16 and 12 px above; Arrange shows no tag; a tag painted (clipped screenshot pixels); the other `e2e/kit-next-*.spec.ts` green (Arrange geometry and B13's label order unchanged); `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
