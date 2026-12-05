# rd-frame-table

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-table
Status: done

## Scope

Redesign program stage `rd-frame`, item R7 (Owner 2026-12-05): the table, its camera and the status line in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` 4.1, 4.8 and the Designer spec `rd-frame` (§2 tree, §3 rows Table, ZoomItem, StatusLine, §4.1, §4.8, §5 A14 and A15, §6 R7, §7 R7). Owner decisions D8 (no interface size), D9 and D10.

- [x] `uikit/next/src/frame/Table/`: `Table` (replaces `TableStandIn`'s place in `EditorFrame`'s table slot; the content under the camera, the bars over it, the status line at the top centre, `--pk-status-top`), `useCamera` (zoom, offset, fit; `fitSpread()`, `actualSize()`, `zoomBy(step, at?)`; Ctrl + wheel / pinch at the pointer, `Ctrl +` / `Ctrl −` at the centre, `Ctrl 0` fits; the product's limits and steps as numbers), pan (Space held and a drag, or H until V or Esc; `grab` / `grabbing`; only when the content is larger than the table)
- [x] `uikit/next/src/frame/ZoomItem/`: the zoom item at the end of Design's `SpreadBar` and its F8 `Menu` (`Fit spread` with `Ctrl 0` and a tick only at fit, `100 %`; 196 wide, 16 px above the item, right edges in line; the item `--tint-on` while open; never reads "Fit")
- [x] `ui/StatusLine` edit: the action leaves; the frame's look (28 tall, padding 0 12, radius 8, `--surface`, hairline + contact shadow, 12.5 / 500 `--ink-2`, `<b>` 600 ink, one line); `aria-live="polite"`; in 120 ms, out 240 ms after the gesture ends; the rd-foundation card "Toast and status line" and its e2e pins follow (the "Action in the status line" row leaves)
- [x] The frame's `ToastRegion` with `--pk-toast-bottom` = the tray's height + 76 on a spread, + 26 on the whole book
- [x] Scenarios A14 `Zoom menu` and A15 `Status line` (`frame/scenarios/editor-chrome-toolbar/14-*.tsx`, `15-*.tsx`)
- [x] `e2e/kit-next-frame-table.spec.ts`
- **Browser check:** `/uikit/next/#/full/editor-chrome-toolbar?scenario=Design` at 1440 × 900: Ctrl + wheel zooms at the pointer, `Ctrl 0` fits (86 %), the zoom item's menu, Space + drag pans only when zoomed in; `?scenario=Status line`: the line under the ruler's place, a drag over the table shows the next sample and it fades out on release
- **Done when:** `e2e/kit-next-frame-table.spec.ts` green on `#/full/editor-chrome-toolbar?scenario=…` at 1440 × 900 for every §6 R7 check: status line box and place (top 12; 34 with rulers; x centre = the table's centre; top 90 in A15), timings sampled per animation frame, no button inside; zoom at the pointer keeps the point under it (≤ 1 px), `Ctrl 0`, `Ctrl +`, `Ctrl −`; the item never reads "Fit"; menu box (196, 16 above the item, right edges in line), the tick only at fit; Space and H pan, the cursor, no pan when the content fits; `--pk-toast-bottom` in both views, the toast painted above it; sizes ≤ 0.5 px, colours exact, the status line checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
