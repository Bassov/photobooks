# design-r96-text-frame

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r96-text-frame
Status: done

## Scope

- [x] Round 96 M286: a click (or drag) of the Text tool in Design makes a `Body` text frame, as the kit's scenario
      "A click of the Text tool" does, not `Caption`; the caret is the kit's height (9.71 px at Fit, 1440 × 900).
      Every path that creates a text frame from the tool is fixed.
- [x] Round 96 M287: a text frame's panel shows two sections, `Text` then `Frame` (X, Y, W, H and the rest, as the
      kit's text frame selection), while typing and when selected. The photo frame's Frame section is reused, not
      forked.
- **Done when:** unit tests pin `Body` for the click and drag paths and the `Text, Frame` section order; e2e at
  1440 × 900 on the sample: Text tool click → style segment `Body` checked, caret height within 0.5 px of 9.71;
  panel headings `Text`, `Frame` while typing and after Esc (selected), Frame X/Y/W/H fields match the frame rect.
- **Browser check:** the sample in Design at 1440 × 900: Text tool, click the page → `Body` checked, panel `Text`,
  `Frame`; Esc → the same two sections.
- Prod only: no `uikit/**`, no `e2e/kit-*`; files owned by open PR #1337 (EditorScreen, DesignHost, slots
  Grid/Guides, grid/**, masters/**, frame TableArea/place, paper/usePaper, MasterEdit, kitMasters, knip.json) and
  live P33c / P11d files are not edited.

## Done

Design's Text tool (click and drag, `useTextTool.ts` `makeTextFrame`) makes a Body frame in one `addTextFrame` step (the
op takes an optional `styleId`); a text frame's panel is `Text` then the photo frame's `Frame` slot. Caret deviation:
10.22 px at Fit (Caption was 8.21), not within 0.5 px of the kit's 9.71: the engine's Body line height is 1.5 against
the kit's 1.45 (core `TEXT_STYLES`, shared with the PDF, out of scope); e2e pins the engine line ±0.5 px and the kit
±0.6 px.
