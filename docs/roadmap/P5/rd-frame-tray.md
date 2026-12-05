# rd-frame-tray

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-tray
Status: done

## Scope

Redesign program stage `rd-frame`, item R5 (Owner 2026-12-05): the photo tray in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` 4.2 and the Designer spec `rd-frame` (§1 photographs, §2 tree, §3 rows Tray and TrayLine, §4.2, §5 page `editor-shell-filmstrip` B01, B04–B06, B09–B11, §6 R5, §7 R5). Owner decisions D8 (no interface size), D9 and D10. Not here: reading and checking, the "not added" link and its popover, missing tiles (R6).

- [ ] `uikit/next/src/frame/Tray/`: `Tray` at rest (98 in Arrange: head of two lines, the strip, `Fill empty frames`, the folder button and its menu), Unplaced, the sort menu with a tick, the low-res link, picking (click, Shift, Ctrl, Esc; ← → Home End, Shift, Space), the height handle (drag, ↑ ↓, 56–104, double click), tile tooltips, the cover (no `Fill empty frames`); `TrayLine` (one line, 40, in Design)
- [ ] The tray's 38 photographs and their credit lines; the sample photos in `frame/demo/sampleBook.ts`
- [ ] Scenarios B01, B04–B06, B09–B11 as files under `frame/scenarios/editor-shell-filmstrip/`, the tray put into `EditorFrame` through its `tray` slot
- [ ] `e2e/kit-next-frame-tray.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-shell-filmstrip` at 1440: the seven scenarios in the card; picking by pointer and keys; Unplaced, low-res and the sort narrow and order the strip; the handle changes the tray's height; Design shows the one line
- **Done when:** `e2e/kit-next-frame-tray.spec.ts` green on `#/full/editor-shell-filmstrip?scenario=…` at 1440 × 900: the tray's numbers of spec §3 (98 tall, head lines, strip 76, tiles 63.89, `Fill empty frames` 143 × 34 at x 1105, folder button 160 × 34 at x 1264; one line 40), the counts line, the Unplaced filter and the empty line, the sort menu's tick and order, the low-res link, picking by pointer and keys, the handle's limits 56 and 104, the tile tooltip, the folder menu's items, no `Fill empty frames` on the cover; sizes ≤ 0.5 px, colours exact; the tray checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
