# rd-masters-changes-list

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-changes-list
Status: done

## Scope

Redesign stage `rd-masters`, item M14 (Designer spec `rd-masters` 3 `MasterSection` list, 4.5 "The list", 5, 6 M14, 7; hand-off `rd-masters.md` 4.5 "The list", Studio `06`, `49`; phase K, new kit tree `uikit/next/` only). `Changed on this spread` on a spread in Design: its words, its rows' states, reset one and all, the inspector's select. MI09–MI12.

- [x] `masters/demo/changeWord.ts` + `changeWord.test.ts`: the word by what differs from the master's item (place, size or angle → `moved`; text, style or alignment → `edited`; both → `moved, edited`; nothing → `changed`), a hidden item `hidden`; the rows' names (`Running head, left`, `Page number, right`, `Chapter title`, `Text, left`); changed items in the master's order, then hidden ones
- [x] `design/Inspector/MasterSection` (rd-design's `MasterSection`, the list's rows, words, reset and tooltip; its caller unchanged): a `ul` labelled `Changed on this spread`, rows 24 tall 8 apart; under the pointer the `--fill` ground 8 px past both ends, radius 2; a row under the pointer or with focus inside tells its host; buttons `Reset Running head, left to master`, under the pointer `--tint` and ink, tooltip `Reset to master` 112 × 28, 8 px above, its right edge 6 px past the button's; a row reset leaves, focus to the next row's button, else `Edit master`
- [x] `design/MasterItem`: the line of the item whose row is shown; an item drawn as its master has it once reset; the tag by the spread's master
- [x] `masters/demo/ItemDemo.tsx`, `SpreadPanel.tsx`: in the list's scenarios the Spread panel in the inspector with nothing selected (sample `06`: the left head moved, the right page number hidden); a row's reset says nothing; `Reset to master` under the list: toast `Pages 7–8 follow master A again` with `Undo`; no heading, rows or link with no change; the select as the tag's menu (TG06): the changed items stay as the spread's own frames, toast `Pages 7–8 use master B. 1 changed item stays as the spread’s own` with `Undo`, nothing said when nothing changed stays
- [x] `masters/scenarios/master-items/`: `The list, a row under the pointer`, `One item reset`, `Reset to master, with Undo`, `Master changed from the inspector`
- [x] `e2e/kit-next-masters-changes-list.spec.ts`: MI09–MI12 at 1440 × 900, ≤ 0.5 px; the ground, the item's line and the tooltip checked by paint
- **Browser check:** kit `#/full/master-items?scenario=The list, a row under the pointer` at 1440 × 900: the Spread panel lists `Running head, left moved` and `Page number, right hidden`; the first row has the light ground past both ends and the left head on the page its ink line; the row's button under the pointer shows `Reset to master` above it; pressing it takes the row away without a toast and puts the head back where the master has it
- **Done when:** the e2e above and `changeWord.test.ts` pass; other `kit-next-masters-*`, `kit-next-design-*`, `kit-next-pages`, `kit-next-index` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to M11's `masters/demo/{EditDemo,state,masters,masterOps}.ts*`, `masters/{EditBand,MasterSurface,MasterInspector}/**`, `design/{TextFrame,TextSection,Handles,DesignSurface}/**`, `design/demo/**`, `frame/**`, `ui/**`, `kit/**`, `book/**`, `demo/**`, `start/**`, the old kit tree (`uikit/src/**`), `src/**`, `openspec/`; no interface size (`?ui=`, `--ui-scale`); no loosened tolerance; not M15 (a master's guide), not M11 (item edit)
- **UI kit:** `uikit/next` `#/feature/master-items`
