# rd-frame-tray-reading

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-tray-reading
Status: done

## Scope

Redesign program stage `rd-frame`, item R6 (Owner 2026-12-05): reading and checking in the photo tray, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` 4.2 and the Designer spec `rd-frame` (§3 rows Tray, `LeftOutLink`, `LeftOutPopover`; §4.2; §5 page `editor-shell-filmstrip` B02, B03, B07, B08; §6 R6; §7 R6). Owner decisions D8 (no interface size), D9 and D10. Builds on R5's `frame/Tray` and `frame/TrayLine`.

- [ ] Reading and checking in the tray: `ProgressRow` in line 2 (272 wide, label 12 / 500) in place of the filter and the sort, tiles arriving in sort order with the 320 ms pop, places still to come, `Fill empty frames` off; at the end the row leaves and one toast (`<n> photos from <folder>`, `No new photos in <folder>`, or the two-line toast with `Show`); the folder menu's `Check for new photos` runs it for 2 s
- [ ] `LeftOutLink` (`<k> not added`, `<k> missing`) and `LeftOutPopover` (344 wide, 10 px above the link, left edges in line; title, help, a heading per reason, rows with ×, `Clear the list`; focus to the first ×, back to the link)
- [ ] Missing tiles (`--fill`, the edge inside, the triangle; no tick, full opacity); `TrayLine`'s checking words and 120 × 3 line
- [ ] Scenarios B02, B03, B07, B08 as files under `frame/scenarios/editor-shell-filmstrip/`; a `ToastRegion` in the tray's frame demo
- [ ] `e2e/kit-next-frame-tray-reading.spec.ts`
- **Browser check:** `/uikit/next/#/feature/editor-shell-filmstrip` at 1440: `Reading photos` runs to the end and the toast; `Show` opens the list; × and `Clear the list` empty it; `Two missing` shows the two tiles; Design's one line checks for 4 s; the folder menu's `Check for new photos`
- **Done when:** `e2e/kit-next-frame-tray-reading.spec.ts` green on `#/full/editor-shell-filmstrip?scenario=…` at 1440 × 900: the reading row's numbers (`out-measure.txt` 31 row 1), tiles arrive, Fill disabled, the row leaves, the toast's words; the link and the popover's box (344 wide, 10 px above, left edges in line), rows, ×, `Clear the list`, focus; missing tiles; the one line's progress; sizes ≤ 0.5 px, colours exact; the visible states checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
