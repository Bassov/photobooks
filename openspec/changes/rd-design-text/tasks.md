## Implementation

- [ ] 1. `TextFrame` component + CSS (Title, Body, caret, `+`, empty at rest), drawn by `DesignSurface` with `typing`
- [ ] 2. Typing: `typing.ts` + `useTyping.ts`, Enter / double click / Esc / press elsewhere, no handles, no turn place
- [ ] 3. Text tool: click → 60 × 14 mm inside the page, drag draws; Body frame selected with the caret
- [ ] 4. Scenarios TX01–TX06, the `text-frames` page and its notes; index pins
- [ ] 5. `e2e/kit-next-design-text.spec.ts`

## Manual test scenarios

1. `#/full/text-frames?scenario=Selected`: 2 px line, eight handles, `+` over the corner handle.
2. Text tool, click on page 7: a 60 × 14 mm frame with the caret; type, Esc: selected with handles.
