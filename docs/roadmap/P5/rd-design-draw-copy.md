# rd-design-draw-copy

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-draw-copy
Status: done

## Scope

Redesign program stage `rd-design`, item D7 (Owner 2026-12-05): drawing a frame with the Frame tool and carrying a copy with Alt in Design mode of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-design` 4.1, 4.2 (`05f`, `37` 1.5) and `rd-design-1` 4.2; the Designer specs `rd-design` (§3 `NewFrame`, `CarriedCopy`, §4.1 Alt-drag, §4.2, §5 FH07, FH08, §6 D7, §7 D7) and `rd-design-1` (§4.2 a gesture's status line, §6 D7 line). Owner decisions D8 (no interface size), D9 and D10. A click of the Frame tool makes nothing (Spec 4.2 and hand-off 4.2 agree). The Text tool's frames and typing are D16's; here the Text tool only gives its cursor.

- [x] The tool: the bar's `Select` / `Frame` / `Text` follow the demo's state (`V`, `F`, `T` on the spread); with `Frame` or `Text` the table's cursor is `crosshair` (handles and frames too), no hover line and no turn place (addendum rd-design-1 6 D7)
- [x] Drawing: a press of the Frame tool on the paper, from 3 px; the box cut to the spread, its moving edges snap as a moved frame's (the caught edge left open), Shift square, Alt from the middle (both read on move and key); `NewFrame` (ground `#eef0ec`, 1 px ink 18 % inside, 2 px ink outside, no handles, no words); `New frame 77 × 68.6 mm` on the status line, gone by rd-frame's gesture rule; let go: an empty frame, selected, step `New frame`, the tool back to Select; a click, a box under 5 × 5 mm and Esc make nothing
- [x] Alt-drag: the frame stays, `CarriedCopy` (the photo, 2 px ink, no handles, the frame's size and turn) follows the pointer and snaps; let go: the copy joins the spread, selected, step `Copy frame`; Esc drops it, the frame stays selected
- [x] Scenarios FH07 `A copy carried with Alt`, FH08 `Drawing a frame` (`frame-selection-handles`, `07-draw-copy.ts`)
- [x] `e2e/kit-next-design-draw-copy.spec.ts`
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Frame%20selected` at 1440 × 900: press `F`, drag on page 7: the ground, `New frame … mm` on the status line, Shift square, Alt from the middle; let go: an empty frame selected and the Select tool; 11 px out of a selected frame's corner with `F` or `T` the cursor is `crosshair`; Alt-drag the hero: the hero stays, the copy is selected. `A copy carried with Alt` and `Drawing a frame` show the stills.
- **Done when:** `e2e/kit-next-design-draw-copy.spec.ts` green at 1440 × 900 for every D7 check line of both Specs, FH07/FH08 numbers ≤ 0.5 px, the drawn ground checked by paint once; existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
