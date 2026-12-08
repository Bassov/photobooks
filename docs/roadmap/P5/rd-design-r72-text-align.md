# rd-design-r72-text-align

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r72-text-align
Status: done

## Scope

Designer parity p2 (2026-12-08) M234: in the new kit (`uikit/next/`) the inspector's Text section `Align` draws the frame-align icons `alL`, `alC`, `alR` (a bar and two boxes). Studio `07` and `07b` draw the text-align icons (three lines, `M2.5 4h11M2.5 8h7M2.5 12h9` and its centre and right forms), already in the kit icon set as `tl`, `tc`, `tr`.

- [x] `TextSection` Align draws `tl`, `tc`, `tr`; its callers (Design text frame panel, masters text panel, masters changed-word panel) follow
- [x] e2e: TX01, TX02, TX07 at 1440 × 900, the three Align buttons draw `tl`, `tc`, `tr` (path `d` and paint); the several-frames Align still draws `alL`, `alC`, `alR`
- **Browser check:** `/uikit/next/#/full/text-frames?scenario=Body with live parts`, Text section Align: three-line icons left / centre / right
- **Done when:** the e2e above passes; changed specs green; PR body lists M234 before → after per button
- **Hard nos:** no edits to the icon module, `DesignSurface/**`, `SpreadPaper/**`, `uikit/src/**`, `src/**`
- **UI kit:** `uikit#/full/text-frames` (Studio `07`, `07b`)
