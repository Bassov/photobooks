## Implementation

- [x] 1. `limits.ts` built-in styles and ranges; `demo/styles.ts` pure state (looks, own styles, names) — e2e `IN09` (proposed and taken names)
- [x] 2. `FrameSection`: the Style list with the rule, `Your own`, `Save as a style…`; Mat, Line, Corners rows — e2e `IN07`, `None shows no rows`
- [x] 3. `StyledFrame` over rd-book `Slot` — e2e `IN08` (mat 5.66, radius 7.54), `IN07` (line and mat by paint)
- [x] 4. `SaveStyleDialog` — e2e `IN09`
- [x] 5. `InspectorDemo`: styles state, dialog, styled frames on the paper; the start's `styles` — e2e `IN07`–`IN09`
- [x] 6. Scenarios IN07, IN08, IN09 — `scenarios/inspector/07-*`, `08-*`, `09-*`
- [x] 7. `e2e/kit-next-design-styles.spec.ts` — 4 tests green; `e2e/kit-next-design*` 45 green

## Manual test scenarios

1. IN07: the Style list open over the inspector, White mat ticked, `Your own` with its row, Mat 6, Line 0.5, Corners 0 under Style.
2. IN08: three frames on pages 7–8 with White mat, Hairline, Soft corners; nothing selected.
3. IN09: the dialog with `White mat 2` selected; clear it (Save off); type `Wide mat, thin line` (message); type `Mine`, Enter: the row under `Your own`, the frame's Style reads `Mine`.
