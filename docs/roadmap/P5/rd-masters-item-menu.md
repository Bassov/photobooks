# rd-masters-item-menu

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-item-menu
Status: done

## Scope

Redesign stage `rd-masters`, item M12 (Designer spec `rd-masters` 3, 4.5, 6, 7; hand-off `rd-masters.md` 4.5, Studio `06`, `06d`, `49`; phase K, new kit tree `uikit/next/` only). A master's items on a spread in Design answer the Select tool: the 1 px ink line under the pointer, a click's sentence, the item's menu, Override (menu or Ctrl Shift click) and Hide with `Undo`. MI01–MI04, MI08.

- [ ] `design/MasterItem`: an optional `MasterItemContext` (`live.ts`); under it the item answers the Select tool only: `:hover` ring `0 0 0 1px` ink over the dashed line (Studio `.k-hov`), a press starts nothing (no marquee, no selection), a click says, a right click opens the menu at the pointer, Ctrl / ⌘ Shift click overrides; a hidden item is not drawn. Without the context (rd-design's pages) nothing changes
- [ ] `masters/ItemMenu`: `FrameMenu`'s pattern copied: F8 `Menu`, 214 wide, at the pointer, `Override on this spread`, `Hide on this spread`, 68 tall
- [ ] `masters/demo/changes.ts`: a spread's changes (`changed` / `hidden`), `override`, `hide`, the Hide toast's words (`Page number hidden on pages 7–8`)
- [ ] `masters/demo/ItemDemo.tsx`: rd-design's `DesignDemo` as it is, inside the context; the status line `Right-click to change this on the spread. It comes from master A` 2.5 s; Override's sentence once a kind; Hide's toast (R7 `ToastRegion`) with `Undo`
- [ ] `masters/scenarios/master-items/01-item-menu.ts`: `At rest`, `Under the pointer`, `A click says`, `Item menu`, `Hidden, with Undo`
- [ ] `e2e/kit-next-masters-item-menu.spec.ts`: MI01–MI04, MI08 at 1440 × 900, ≤ 0.5 px; paint check of the hover line
- **Browser check:** kit `#/full/master-items?scenario=At rest` at 1440 × 900: the right running head of pages 7–8 under the pointer has the ink ring; a click shows the sentence; a right click opens the two-row menu; Hide removes it and the toast's `Undo` brings it back
- **Done when:** the e2e above passes; other `kit-next-masters-*` and `kit-next-design-*` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `design/DesignSurface/**`, `design/demo/**`, `design/FrameMenu/**`, `masters/MastersRow/**`, `masters/MasterMenu/**`, `masters/demo/TagDemo.tsx`, `masters/demo/masterOps.ts`, the old kit tree (`uikit/src/**`), `src/**`, `openspec/`; no interface size (`?ui=`, `--ui-scale`); no loosened tolerance
- **UI kit:** `uikit/next` `#/feature/master-items`
