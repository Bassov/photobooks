# rd-design-move-size

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-move-size
Status: done

## Scope

Redesign program stage `rd-design`, item D4 (Owner 2026-12-05): moving and sizing a frame on the spread in Design, with the snap line on a column, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.1, 4.5 (`05`) and `rd-design-1` 4.1; the Designer spec `rd-design` (§3 rows FrameOutline, SnapLine, SnapLabel; §4.1 moving and sizing, §4.5 snap, §4.10 a frame being moved; §5 FH03, FH04, GR03, GR06; §6 D4; §7 D4) and its addendum `rd-design-1` (4.1: the small frame's hit squares keep working while dragging). Owner decisions D8 (no interface size), D9 and D10. Guide snap, the lying line and equal gaps are D5; lock and turn D6; the Frame tool D7.

- [x] Moving and sizing in `design/demo/`: a drag on a frame moves the selection after 3 px, each of the eight handles sizes its edges, Shift keeps the proportion, the smallest frame is 5 × 5 mm, all kept on the spread; Esc, a lost pointer or the window's blur give the frames back; no hover line while a drag runs
- [x] `design/demo/snap.ts`: a moved or sized edge (a moved frame's middle too) catches within 6 screen px on the upright axis: margin, column, frame edge, page middle, nearest first, that order at the same distance; `column n` counted from the page's outside edge; nothing with `Snap` off; columns and margins only with `Grid` on
- [x] `SnapLine` (1 px magenta over the page's margin box plus 0.02 of the spread above and below, 9 × 1 tick at its top) and `SnapLabel` (mono 11 / 500 `--on-ink` on magenta, padding 4 6, radius 3, centred under the line's lower end); the selected frame's caught edge left open
- [x] Scenarios: FH03 `Sizing, caught by a column` and FH04 `Moving a frame` (`frame-selection-handles`), GR03 `Snap to a column` and GR06 `Snap off` (`layout-grids-render-snap`); the caught picture is a still until the first press
- [x] `e2e/kit-next-design-move-size.spec.ts`
- **Browser check:** `/uikit/next/#/full/frame-selection-handles?scenario=Sizing, caught by a column` at 1440 × 900: the hero on page 7 selected, a magenta line on its left edge with `column 3` under it, the frame's left line open; drag the hero, it moves; drag each handle, the frame sizes; drag the left handle near column 3, the line and label come back; with `Snap off` nothing magenta shows.
- **Done when:** `e2e/kit-next-design-move-size.spec.ts` green at 1440 × 900 for the §6 D4 check: a drag moves the hero, each of the eight handles sizes it; the `column 3` label 61 × 19 magenta under a 1 px line (344 tall); the caught edge has no ink line (paint); `Snap off` draws no magenta in a drag across a column (paint); a 9.43 px frame still moves from its middle and sizes from its corner; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
