# rd-foundation-r61-digit-dash

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-r61-digit-dash
Status: done

## Scope

Redesign program stage `rd-foundation`, round 61 (Designer parity p3 2026-12-07, NOT PASS), kit only, new tree `uikit/next/` only. Must M197 of `shared/design/rd-foundation-parity.md`; design: Studio hand-offs `rd-foundation.md` / `rd-foundation-1.md` (an en dash between two digits drawn 1.45× wide with 0.1em each side, Studio `kit.js` `ranges()`, `.k-nd`). Owner decisions D8, D9, D10 / D10.11 stand.

- [x] M197: `ui/List` facts, `ui/Menu` heading and item labels and `ui/Toast` words pass string text through `ui/NumRange`; the Components page Toolbars pager and the `Pages 60–61` menu button do too. Only digit–dash–digit changes; non-string children pass through untouched
- **Browser check:** `/uikit/next/` Components page: the pager `7–8 / 26`, the Lists facts `20–120`, the toast `Pages 9–10 deleted`, the menu heading `Master of pages 7–8` and the button `Pages 60–61` draw the wide dash
- **Done when:** `e2e/kit-next-foundation-r61.spec.ts` at 1440 × 900: each dash is one `.pk-nd` 8.7 ±0.3 wide (11.5–12 px type) or 10.15 ±0.3 (13 px); text widths within 0.5 of the mock-ups (pager 46.38, facts 207.28, toast text 122.59, heading 111.28); a List row and a Menu item without a range keep the same DOM text and no `.pk-nd`; `e2e/kit-next-lists`, `-feedback`, `-buttons`, `-toggles`, `-foundation-r57` and changed specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
