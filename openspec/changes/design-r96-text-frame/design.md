## Decisions

1. **Body at creation, one op.** `addTextFrame` (op + `src/core/ops/frames.ts`) gains `styleId?: TextStyleId`, default `caption`. Design's `makeTextFrame` (`useTextTool.ts`, the only Design caller; its click and drag paths both go through it) passes `body`. A follow-up `setTextStyle` would add a second undo step, so it is not used. The default stays `caption` for the old editor, fixtures and the clipboard tests.
2. **Caret follows the style.** An empty frame's caret is one line of the engine's type (kit `TextMarks` reads the `.spread-frame-text` line height). With `body`, it measures 10.22 px at Fit (Caption gave 8.21; the kit gives 9.71). The 0.51 px left comes from the engine Body line height (1.5) against the kit's 1.45. Those are core `TEXT_STYLES`, which the PDF shares, so they are out of this item. e2e pins the engine line ±0.5 px and the kit ±0.6 px.
3. **Text, then Frame.** `PanelHost` `'text'` renders `<Text/><Frame/>`. `slots/Frame` already takes any picked frame (`usePickedFrame`) and feeds `FramePanel`, as the kit's `TextPanel` passes the photo frame's `OneFrameSection`. Typing keeps the frame picked, so both sections show while typing and after Esc.

## Touch-set & Test Plan

- Files: `src/core/ops/frames.ts`, `src/core/ops/applyBookOp.ts`, `src/polka/editor/design/text/useTextTool.ts`, `src/polka/editor/design/PanelHost.tsx`. Tests: `src/core/ops/textFrames.test.ts`, `src/polka/editor/design/text/useTextTool.test.ts`, `src/polka/editor/design/PanelHost.test.tsx`, `e2e/polka-design-text-frame.spec.ts` (new). Spec delta: `layout-geometry`.
- Reuse: `slots/Frame` / `FramePanel`, `openDesign`-style setup from `e2e/polka-design-text.spec.ts`.
- Unit: `addTextFrame` with and without `styleId`; the click and drag paths store `body`; PanelHost text order `text slot` + `frame slot`.
- e2e (1440 × 900, sample): click → `Body` checked, caret height 9.71 ± 0.5 px; headings `Text`, `Frame` while typing and after Esc; X/Y/W/H fields equal the frame rect in mm.
