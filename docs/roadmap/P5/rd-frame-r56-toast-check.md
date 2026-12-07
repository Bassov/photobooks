# rd-frame-r56-toast-check

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-r56-toast-check
Status: done

## Scope

Redesign program stage `rd-frame`, round 56 (Designer parity p2 2026-12-07, NOT PASS; Owner 2026-12-05): Musts M188 and M189, kit only, new tree `uikit/next/` only, page `editor-chrome-toolbar` (the tray mounted there by #876). Design: spec rd-frame 4.1, rd-foundation-1 line 121 (toast place), Studio hand-off `rd-frame` 4.1, 4.2. Owner decisions D8 (no interface size), D9, D10.

- [x] M188: a toast on the toolbar page stands above the tray: the tray's height + 26 on the whole book (toast bottom y 776 at 1440 × 900, was 874, 72 px inside the tray), + 76 on a spread; the bar's own toasts (Making the book, Not saved) go on the frame's region; one rule with the tray page (`useTrayHeight` + `ABOVE_TRAY`)
- [x] M189: the folder menu's `Check for new photos` on the toolbar page (Whole book, Spread) runs the check row for 2 s and ends with one plain toast `No new photos in 2026-02 Oahu`, as the tray page does
- [x] `e2e/kit-next-frame-r56-toast-check.spec.ts`
- **Browser check:** `/uikit/next/#/full/editor-chrome-toolbar?scenario=Making%20the%20book` at 1440 × 900: after 6 s the toast's bottom is 26 px above the tray; `?scenario=Spread`: folder menu → Check for new photos → after 2 s one toast `No new photos in 2026-02 Oahu` 76 px above the tray.
- **Done when:** `e2e/kit-next-frame-r56-toast-check.spec.ts` pins the toast bottoms ≤ 0.5 px with a paint check (`elementsFromPoint` at the centre of the tile under the toast hits the tile) and the check's single toast within 4 s; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**`, `src/**` untouched
