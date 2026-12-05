# rd-frame-photobar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-photobar
Status: done

## Scope

Redesign program stage `rd-frame`, item R8 (Owner 2026-12-05): the photo bar in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-frame` 4.7 and board `32`, the Designer spec `rd-frame` (§2 tree, §3 row PhotoBar, §4.7, §5 page `photo-bar` C01–C06, §6 R8, §7 R8). Owner decisions D8 (no interface size), D9 and D10. Caption and Replace behaviour beyond the bar is `rd-book` (B8/B9).

- [x] `uikit/next/src/frame/PhotoBar/`: `PhotoBar` (`zoom`, `on`, `place="lower"|"upper"`): ink, 36 tall, radius 10, padding 4 4 4 10, 12 / 600; the zoom slider 100–400 % (track 38 × 2, thumb 14, halo 5 px on-ink 22 % while held, the number follows; ← → 5, Shift 25, Home / End), a rule, Rotate, Caption, Replace, Remove (28 tall, padding 0 7, radius 6; on-ink 16 % hover, 30 % + scale 0.97 held, 24 % on; focus 2 px `--yellow`, offset 1); `role="toolbar"` `aria-label="Photo"`; Tab walks the slider and the four buttons, Esc lets the photo go; placement inside the photo's lower edge 10 px up, centred; wider than the photo it keeps its width and centre, clamped to the table 8 px clear; upper place 10 px down when the lower edge is out of the table or under 12 px above the bar under the spread
- [x] Page `photo-bar` "Photo bar" joins the registry (`pages/rd-frame.ts`) with scenarios C01 At rest, C02 Zoom 160 %, C03 Caption on, C04 Replace on, C05 Narrow photo, C06 At the upper edge (demo: a piece of a page 440 × 176 `--page`, one photo selected, on a `--paper` stage, live)
- [x] Components card "Photo bar" (span 12, after Toolbars, no side row): the nine cells of `32` as specimens, `data-force` for cells 2 to 4
- [x] `e2e/kit-next-frame-photobar.spec.ts`
- **Browser check:** `/uikit/next/#/feature/photo-bar` at 1440: the six scenarios; hover, Tab, press, the slider, Caption and Replace toggle; Esc lets the photo go; `#/components/photo-bar` shows the card
- **Done when:** `e2e/kit-next-frame-photobar.spec.ts` green on `#/full/photo-bar?scenario=…` at 1440 × 900: bar box 366 × 36 and parts (buttons 51 / 58 / 60 / 61 × 28, track 38 × 2, rule 1 × 16) and each tint; focus ring yellow, offset 1; Tab order slider → Rotate → Caption → Replace → Remove; slider keys and the halo; Esc lets the photo go; C05 bar x −88 against the photo, clamped at a table edge; C06 bar y 10; the card renders on the components page and equals the real states; sizes ≤ 0.5 px, colours exact; the bar checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
