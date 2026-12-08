# rd-design-r72-typing-handles

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r72-typing-handles
Status: done

## Scope

- [x] M233 (rd-design p2, kit `uikit/next/` only): a text frame keeps its selection handles while the caret is in it (Typing, New text frame, Enter / double click / Text tool). The handle set follows the small-frame rule (`handleSet`) as for any selected frame; the `+` of a left-out text then stands clear of the corner handle as after Esc (right edge 6.5 px outside the line, bottom 12.5 px above it). Crop and locked frames still show no handles; the bar keeps Select while typing.
- [x] e2e pins that asserted "no handles while typing" updated; changed specs green.
- **Browser check:** `/uikit/next/#/full/text-frames?scenario=Typing` and `New text frame` at 1440×900: eight 9 × 9 handles on the typed frame; `+` offsets vs the line ±1 px.
