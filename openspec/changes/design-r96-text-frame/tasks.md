## Implementation

- [ ] 1. `addTextFrame` op and core function take an optional `styleId` (default `caption`); unit tests in `textFrames.test.ts`.
- [ ] 2. Design's `makeTextFrame` makes a `body` frame (click and drag); unit tests in `useTextTool.test.ts`.
- [ ] 3. `PanelHost` draws the Text then the Frame slot for a text frame; unit test in `PanelHost.test.tsx`.
- [ ] 4. e2e `e2e/polka-design-text-frame.spec.ts`: Body checked, caret height, Text/Frame headings while typing and after Esc, X/Y/W/H match the rect.

## Manual test scenarios

1. Sample in Design at 1440 × 900: Text tool, click the page → `Body` checked, caret as tall as the kit's; panel `Text`, `Frame`.
2. Type a word, Esc → the frame stays selected with `Text`, `Frame`; X/Y/W/H match the frame.
