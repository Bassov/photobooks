# rd-design-snap-more

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-snap-more
Status: done

## Scope

Redesign program stage `rd-design`, item D5 (Owner 2026-12-05): guide snap, the lying snap line and equal gaps in Design mode of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.5 (`37` row 3); the Designer spec `rd-design` (§3 rows `SnapLine`, `SnapLabel`, `GapMeasure`; §4.5 snap rules; §5 GR04, GR05; §6 D5; §7 D5). Owner decisions D8 (no interface size), D9 and D10. Handles, lock, the Frame tool, the inspector and several-frame selection are not in this item.

- [ ] Guides catch: an upright guide catches a moved or sized frame's left, right edge or middle, a lying guide its top, bottom edge or middle; `guide` comes first at the same distance; `Guides` or `Snap` off and nothing catches a guide
- [ ] The lying `SnapLine`: 1 px magenta from the caught frame's far end to its page's nearer edge, a 9 px tick at its left end; its `SnapLabel` 8 px beside the left end, centred on the line, when 60 px of table stand there, else 8 px beside the right end; the caught edge has no ink line
- [ ] `GapMeasure`: a frame moved into a row of two others catches equal gaps when nothing else caught on that axis: a 1 px magenta measure across each gap at half the frames' height with 9 px ticks at both ends, one `equal gaps, 5 mm` label 8 px under the frames, centred under the first gap
- [ ] Scenarios GR04 `Snap on a guide` and GR05 `Equal gaps` (`layout-grids-render-snap`)
- [ ] `e2e/kit-next-design-snap-more.spec.ts`
- **Browser check:** `/uikit/next/#/full/layout-grids-render-snap?scenario=Snap on a guide` at 1440 × 900: the lower right frame of page 8 has its top on the lying guide, a magenta line from the spine to its right end, `guide` 8 px left of the line; drag the frame, the line goes and comes back when its top nears the guide. `Equal gaps`: three frames in a row on page 7, two magenta measures in the gaps and `equal gaps, 5 mm` under the first gap; drag the left frame away and back, the measures come back within 6 px.
- **Done when:** `e2e/kit-next-design-snap-more.spec.ts` green at 1440 × 900 for the §6 D5 check (`guide` label at the left end of a lying line, 8 px away; two measures with 9 px ticks, one `equal gaps, 5 mm` label 104 wide 8 px under the frames), GR04 and GR05, ≤ 0.5 px, magenta `rgb(229, 0, 126)` checked by paint once; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
