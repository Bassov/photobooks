# rd-design-styles

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-styles
Status: done

## Scope

Redesign program stage `rd-design`, item D11 (Owner 2026-12-05): frame styles in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7 and `38`; the Designer spec `rd-design` (§1 the product's numbers into `demo/limits.ts`; §3 rows SaveStyleDialog, StyledFrame; §4.7 ranges; §4.10 frame styles on the page and `Save as a style…`; §5 IN07–IN09 by glob, `pages/rd-design.ts` not edited; §6 D11; §7 D11). Owner decisions D8 (no interface size), D9 and D10.11. `DesignSurface` (open PR #816) is not edited: drawing a styled frame there in place of its `Slot` is one line for a later item.

- [x] The Style list in the Frame section: `None`, `White mat`, `Hairline`, `Soft corners`, a rule, the heading `Your own` with the sample book's own styles, a rule, `Save as a style…`; any style but None adds the rows `Mat`, `Line`, `Corners` (mm; Mat 0–50, Line 0–10, Corners 0–100); a number changed by hand keeps the style's name
- [x] `StyledFrame` over rd-book's `Slot`: the line on the frame's edge inside it, the mat between line and photo, the corners on the frame and, less mat and line, on the photo; the inspector demo draws a styled frame with it
- [x] `SaveStyleDialog`: 400 wide, `Name` field holding the present name selected (`White mat 2` for a built-in style), `Cancel` and `Save style`; empty name turns `Save style` off; a name in use shows `A style with this name exists`; Enter saves, Esc cancels; the saved style stands under `Your own` and is the frame's style
- [x] `design/demo/limits.ts`: the three built-in styles (`src/core/ops/frameLook.ts`) and the style ranges
- [x] Scenarios IN07 `A frame style, the list open`, IN08 `The built-in styles on the page`, IN09 `Save as a style` (`inspector`, built through the glob)
- [x] `e2e/kit-next-design-styles.spec.ts`
- **Browser check:** `/uikit/next/#/full/inspector?scenario=Save as a style` at 1440 × 900: the dialog over the Design page; clearing the name turns `Save style` off; typing `Wide mat, thin line` shows the message; `White mat 3` and Enter adds it under `Your own` with the frame's style set.
- **Done when:** `e2e/kit-next-design-styles.spec.ts` green at 1440 × 900 for every §6 D11 check: list rows and the heading `Your own`; the three rows appear with a style; the page shows mat 5.66 px and radius 7.54 px at Fit, the mat and the line checked by paint; the dialog 400 wide, `Save style` off on an empty name, the message on a name in use; IN07–IN09 open; sizes ≤ 0.5 px; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
