# rd-design-turn-page

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-turn-page
Status: done

## Scope

Redesign program stage `rd-design`, item D23 (Owner 2026-12-05): turning a frame from the page in Design mode of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-design` 4.1, `rd-design-1` (`05g`, `43`) and `rd-masters-1` 4.2; the Designer specs `rd-design-1` (§3.1–3.3, §4, §5 FH12–FH15, §6 D23, §7 D23) and `rd-masters-1` (§4.2 `turnCorner` with the handle mode, §5 FH16's pointer picture, §6 D23). Owner decisions D8 (no interface size), D9 and D10. The Angle field (D9), the locked and turned frame at rest (D6), several frames (D8), typing (D16), Crop (D20), the Frame and Text tools (D7) and the card `Small frame` (D25) are not in this item; where their state is not on main the guard is left as a hook.

- [x] `demo/turn.ts`: `TURN`, `turnCursorSvg`, the 24 `grab` and 24 `grabbing` cursor strings (`url("data:image/svg+xml,…") 12 12, grab`), `turnCorner(frame, angle, point, mode)` (`o = 6.5` off `line`, `null` on `sides`), `turnImage`, `turnAngle` (whole degrees, Shift 15°, −180 told as 180)
- [x] The place: beside a corner of the one selected frame with handles, Select tool, the surface root gets `data-turn`, `data-turn-image` and `--pk-turn-cursor`; order handle hit → place → frame → under; a click there (under 3 px) acts on what lies under; no place on a locked frame or several frames
- [x] The turn: from 3 px, the state's angle at every move, `pk-turning` on the document root with the `grabbing` image, `Angle 6°` on the status line (U+2212 minus), the Angle field follows without focus, no snap line or hover line, Shift read on move and key, let go = one undo step `Turn frame` (none when unchanged), Esc / `pointercancel` / blur give the angle back
- [x] `TurnCursor` (the pointer's picture for stills) and the card `150-turn-cursor` (three figures 230, 330, 340 wide)
- [x] Scenarios FH12 `Beside a corner`, FH13 `Turning, 6°`, FH14 `Turning with Shift, 15°`, FH15 `The cursor at each corner` (`frame-selection-handles`, `23-turn-page.ts`); FH16's pointer picture; a held turn ends at the first press or key
- [x] `e2e/kit-next-design-turn-page.spec.ts`
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Frame%20selected` at 1440 × 900: 11 px out of the hero's upper right corner the pointer is the turn cursor; drag from there: the frame turns, `Angle 6°` on the status line, the Angle field runs; Shift steps 15°; Esc gives the angle back; let go and Undo names `Turn frame`. `Beside a corner`, `Turning, 6°`, `Turning with Shift, 15°`, `The cursor at each corner` show the pointer's picture.
- **Done when:** `e2e/kit-next-design-turn-page.spec.ts` green at 1440 × 900 for every `rd-design-1` §6 D23 line and the `rd-masters-1` replacement line, FH12–FH16 pointer numbers ≤ 0.5 px, transforms and colours exact, the turn image checked by paint once; existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
