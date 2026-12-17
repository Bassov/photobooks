## Implementation

- [x] 1. `addTextFrame` op and core function take an optional `styleId` (default `caption`); unit tests in `textFrames.test.ts` ("takes a given style"). Commit 96fc2dff.
- [x] 2. Design's `makeTextFrame` makes a `body` frame (click and drag); unit tests in `useTextTool.test.ts` (`makeTextFrame`, "the Text tool: a click … a drag"). Commit 96fc2dff.
- [x] 3. `PanelHost` draws the Text then the Frame slot for a text frame; unit test in `PanelHost.test.tsx` ("a picked text frame: the Text then the Frame slot"). Commit 96fc2dff.
- [x] 4. e2e `e2e/polka-design-text-frame.spec.ts`: Body checked, caret height, Text/Frame headings while typing and after Esc, X/Y/W/H match the rect. Commit 96fc2dff.

## Manual test scenarios

1. Sample in Design at 1440 × 900: Text tool, click the page → `Body` checked, caret as tall as the kit's; panel `Text`, `Frame`.
2. Type a word, Esc → the frame stays selected with `Text`, `Frame`; X/Y/W/H match the frame.

manual-qa (2026-12-18): problem: harness blocked at the welcome screen (`start-session` covered by the welcome header), both scenarios unreached. Evidence instead: `e2e/polka-design-text-frame.spec.ts` passed (1440 × 900: Body checked, caret 10.22 px, headings `Text`, `Frame` while typing and after Esc, X/Y/W/H = rect, X field top at its middle).
