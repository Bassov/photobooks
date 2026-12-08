# rd-design-r66-panel

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-r66-panel
Status: done

Round 66 of the redesign stage `rd-design` (Designer parity 2026-12-08, NOT PASS). Kit only, new tree (`uikit/next/`): four Musts with one cause, only the `inspector` page mounts the full inspector panel; every other Design page mounts a cut-down one.

## Scope

- [x] One panel on every Design page (Spec 4.7): the Spread panel and the Several panel are shared by the `inspector` page's demo and Design's demo, driven by the same selection, not a per-page copy.
- [x] M210: `layout-grids-settings`, all four scenarios: the slot has the Spread panel (Master select, `Edit master`, Grid `From master` / `Custom`, the eight numbers; read only for From master; `None`, `Edit master` and `From master` off with no master), as `06`, `06c`, `38`.
- [x] M211: nothing selected on any Design page (and after a click on the paper): the Spread panel, `Spread`, `Pages 7–8, 1 empty frame` (`05f`, `06c`).
- [x] M212: several frames (FH09 Marquee, FH10, FH11; FM05 Three frames): Align, Distribute, Order (`layers 3–5 of 6`) and Lock (`1 of 3 locked` when one is locked), as `08`, `08b`, `08c`.
- [x] M214: a locked frame (`Locked`, any frame after Ctrl L): the header's second line `Page 7, locked` (`05d`).
- [x] New `e2e/kit-next-design-r66-panel.spec.ts` (1440 × 900) covers the four with a paint check of the panel; every changed `kit-next-design-*` spec green. Text frames (M213) and the digit dash (M215) stay for `rd-design-r66-text`.
- **Browser check:** `/uikit/next/#/full/layout-grids-settings?scenario=From master`: the Spread panel with the eight numbers read; `frame-selection-handles` / `Three frames, one locked`: Align, Distribute, Order, `1 of 3 locked`; `Frame selected`, Ctrl L: `Page 7, locked`.
