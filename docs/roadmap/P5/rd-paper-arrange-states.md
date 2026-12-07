# rd-paper-arrange-states

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-paper-arrange-states
Status: done

## Scope

Redesign stage `rd-demo`, item P3 of Designer spec `rd-demo-1` (§3 `PhotoInFrame` row and the Paper CSS block's `[data-target]` rule; §4.3 a turned frame; §4.4 Arrange: text is not a target; §5 page `designed-spread` DS03, DS05, DS06, DS07, DS08, DS10; §6 P3; §7 P3; hand-off `rd-demo-1.md` 4.3; accepted `03g`, `62` rows 1–2; phase K, new kit tree `uikit/next/` only). Depends: `rd-paper-styles-turn` (P2). The site, PV06, RD16 are P4.

- [ ] `book/PhotoInFrame` gains `angle?`: the 2 px ink ring turns with the frame (same box, `rotate` about its middle, no handles); the bar stays level; a drag on the photo moves it along the frame's own axes (`(dx·cos a + dy·sin a, −dx·sin a + dy·cos a)` before `useArrange`); `BookDemo` passes the selected frame's angle and box from `paperOf`
- [ ] `frame/PhotoBar/placePhotoBar.ts`: the level box from the frame's fractions and the paper's rect (never the turned ring's bounding box); with `q = round(angle / 90)` odd, width and height swapped about the same middle; unit tests beside it
- [ ] Target rules: a carried photo's outline is the slot's (its radius and its turn), `scale` 1.04 on the inner child only, nothing outside the paper's box, the fold's shade over the frame
- [ ] Scenarios in `book/scenarios/designed-spread/`: DS03 `Turned photo selected`, DS05 `Styled frame takes a photo`, DS06 `Turned frame takes a photo`, DS07 `Over the edge, across the fold`, DS08 `Turned past 45°`, DS10 `Turned under two photos`
- [ ] `e2e/kit-next-paper-arrange-states.spec.ts`: DS03 ring and bar to §4.3's numbers; DS08 bar by the swapped box; a 40 px drag to the right on a frame at 90° moves the photo along the frame's own axis; DS05 outline radius = the slot's, photo `scale` 1.04 on the inner child only; DS06 outline's turn = the slot's; DS07 nothing outside the paper's box, `elementFromPoint` on the fold gives the paper and its pixels are darker over the frame (paint check); DS09 no `.pk-text-frame[data-empty]`, no guide, no handle, one empty photo frame with `Drop a photo`; DS10 at a corner of the hero under s1 `elementFromPoint` gives s1
- **Browser check:** kit `#/full/designed-spread?scenario=Turned photo selected`: the ring turned 4° on s1, the dark bar level under its middle; a drag moves the photo along the frame; `?scenario=Over the edge, across the fold`: s1 cut at the paper's left edge, the fold's shade over s2
- **Done when:** the new e2e and `placePhotoBar` unit tests pass; other `kit-next-book-*`, `kit-next-paper-*` specs green; `uikit:qa:quick` green
- **Hard nos:** no edits to `uikit/src/**`, `src/**`, `uikit/scripts/qa.mjs`, `openspec/specs/`, `shelf/**`, `demo/**`, `design/**`, `masters/**`, `book/Flatplan/**`, `book/FlatplanCell/**`, `ui/**`, `kit/**`, `components-page/**`, `styles/**`, `icons.ts`, other `frame/**` files, other `pages/rd-*.ts`; no interface size (`?ui=`, `--ui-scale`, zoom)
- **UI kit:** `uikit/next` `#/feature/designed-spread`
