# rd-design-inspector-frame

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-inspector-frame
Status: done

## Scope

Redesign program stage `rd-design`, item D9 (Owner 2026-12-05): the inspector of a selected photo frame in Design, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.7 and `05`; the Designer spec `rd-design` (§3 rows Inspector, InspectorHeader, InspRow, PhotoSection, FrameSection, CaptionSection; §4.7; §4.10 the short window; §4.11 ARIA; §5 IN01; §6 D9; §7 D9) and its addendum `rd-design-1` (D9 no change: the Angle field reads the state as X and Y do). Owner decisions D8 (no interface size), D9 and D10. Photo states (D10), styles (D11), spread sections (D12), several frames (D13) are later items.

- [x] `Inspector` (header that stays, sections that scroll inside), `InspectorHeader` (16 px mark, name 600 15, mono sub line), `InspRow` (label 76, control from x 100, `off`), built from F4 fields, F5 `Slider` `Switch`, F13 `Select` without editing them
- [x] `PhotoSection` (photo): file row (64 × 48 place, name, pixels, ppi chip), `Fill` / `Fit`, `Zoom`, `Straighten`, the turn and flip row, `Adjust` folded with its summary, `Reset crop`, `Remove from frame`
- [x] `FrameSection`: X, Y, W, H in mm (X and Y on the frame's own page), Angle, Style, Order (four icon buttons, the end of the way off, `layer n of m` from the back), Lock (the five fields off when locked); typing a number moves or sizes the frame on the page, clamped on leaving (spec 4.7 ranges)
- [x] `CaptionSection`: one field, `Add a caption under the photo`
- [x] Scenario `inspector` IN01 `Frame` (`05`: the hero selected on pages 7–8; rulers off until D2, as GR01) in its own demo composition beside the Design surface
- [x] `e2e/kit-next-design-inspector-frame.spec.ts`
- **Browser check:** `/uikit/next/#/full/inspector?scenario=Frame` at 1440 × 900: the Photo panel at the right (300 wide) for the hero; typing 120 in X and Enter moves the frame on the page; Lock turns X, Y, W, H and Angle off.
- **Done when:** `e2e/kit-next-design-inspector-frame.spec.ts` green at 1440 × 900 for every §6 D9 check: inspector 300 wide; header 65.9; Photo 326.5, Frame 274, Caption 77 tall; X field 112 × 28 at x 34; typing X moves the frame; Lock switch 30 × 18 at x 254; the panel checked by paint once; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
