# rd-book-layouts-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-layouts-bar
Status: done

## Scope

Redesign program stage `rd-book`, item B10 (Owner 2026-12-05): the layouts in the bar under the spread, live, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.6, `33` row 3) and the Designer spec `rd-book` (§3 row LayoutThumb, §6 B10, §7 B10). Owner decisions D8 (no interface size), D9 and D10. The Layouts sheet is B11, not here.

- [x] `book/LayoutThumb/` (`.tsx`, `.css`): the foundation's layout thumb with a plain tooltip 14 px above it; under the pointer the spread shows that layout at once and goes back when the pointer leaves; a click keeps it (2 px ink)
- [x] `book/demo/useLayouts.ts`: the layouts that suit the spread's photos (pages 7–8: `Hero + grid`, `Three and one`, `Four on a line`; `Full page + one` alone), the layout kept and the one under the pointer; Shuffle takes the next that suits, `S`, `Shift [` and `Shift ]` step on and back; the photos move to their new frames in 240 ms on the spring
- [x] `SpreadBar` takes the live layouts and Shuffle (off with one fitting layout: `--ink-3`, `aria-disabled`); `BookDemo` wires them to the spread on the table
- [x] Scenarios LS01 `Layout under the pointer`, LS02 `One fitting layout` under `book/scenarios/layouts-shuffle/`; `layouts-shuffle` becomes built
- [x] `e2e/kit-next-book-layouts-bar.spec.ts`
- **Browser check:** `/uikit/next/#/full/layouts-shuffle?scenario=Layout%20under%20the%20pointer` at 1440 × 900: point at a layout in the bar: it lifts, its name shows above it and the spread takes it; leave and the spread goes back; click keeps it; Shuffle and `S` step through the three; `One fitting layout`: Shuffle off, one thumb
- **Done when:** `e2e/kit-next-book-layouts-bar.spec.ts` green on `#/full/layouts-shuffle` (LS01, LS02) at 1440 × 900: thumb 85 × 32, radius 3, rest / hover (−2 px, `--edge-hover`) / on (2 px ink) shadows; tooltip 14 px above the lifted thumb, centred, plain; hover shows the layout, leaving restores, click keeps; Shuffle, `S`, `Shift [`, `Shift ]`; one layout: Shuffle `--ink-3`, `aria-disabled`, bar 462.38 wide; the hovered layout checked by paint once; sizes ≤ 0.5 px, colours exact; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
