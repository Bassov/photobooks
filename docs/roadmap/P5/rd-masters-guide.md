# rd-masters-guide

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-guide
Status: done

## Scope

Redesign stage `rd-masters`, item M15 (Designer spec `rd-masters` 4.5 "A master's guide on a spread", 5, 6 M15, 7; hand-off `rd-masters.md` 4.5; phase K, new kit tree `uikit/next/` only). A master's guide on a spread in Design: rd-design's `GuideLine`, cyan, it does not move (`Guide locked`), its menu, Override and Hide, its row in `Changed on this spread`. MI13.

- [x] `design/GuideLine`: a press and a right click on its 7 px strip handed to its host (optional props; its caller unchanged)
- [x] `masters/demo/changeWord.ts` + `changeWord.test.ts`: a guide's row name `Guide at 14 mm, across` / `down`, its word `moved` once its place differs, else `changed`; the guides' rows after the hidden ones
- [x] `masters/demo/changes.ts`, `ItemDemo.tsx`: the master's guide of pages 7–8 (14 mm from the spread's top, across) drawn on the spread; a drag past 3 px leaves it and says `Guide locked` for 2.5 s; a right click on its strip opens `ItemMenu` (`Override on this spread`, `Hide on this spread`); overridden it moves as the spread's own guide (its place in the status line while in hand; Esc gives it back); hidden it is gone with the toast `Guide hidden on pages 7–8` and `Undo`; its row resets it
- [x] `masters/scenarios/master-items/`: `A master's guide`, `A master's guide's menu`, `A master's guide moved`, `A master's guide hidden`
- [x] `e2e/kit-next-masters-guide.spec.ts`: MI13 at 1440 × 900, ≤ 0.5 px; the guide's colour and the menu checked by paint
- **Browser check:** kit `#/full/master-items?scenario=A master's guide` at 1440 × 900: a cyan line across the spread 14 mm below its top; dragging it leaves it in place and the status line says `Guide locked`; a right click on it opens the two-row menu; `Override on this spread` then a drag moves it and the Spread panel lists `Guide at 14 mm, across moved`; `Hide on this spread` takes it away and lists it `hidden`
- **Done when:** the e2e above and `changeWord.test.ts` pass; other `kit-next-masters-*`, `kit-next-design-*`, `kit-next-pages`, `kit-next-index` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `design/demo/**` (incl. `useGuides.ts`, `guides.ts`), `design/DesignSurface/**`, `masters/demo/{EditDemo,state,TagDemo,longBook}.ts*`, `book/**`, `frame/**`, `ui/**`, `kit/**`, `demo/**`, `styles/**`, `components-page/**`, the old kit tree (`uikit/src/**`), `src/**`, `openspec/`, `e2e/kit-next-widths.spec.ts`; no interface size (`?ui=`, `--ui-scale`); no loosened tolerance; not M16 (widths)
- **UI kit:** `uikit/next` `#/feature/master-items`
