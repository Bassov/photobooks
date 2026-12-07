## Implementation

- [x] 1. `TextFrame` component + CSS (Title, Body, caret, `+`, empty at rest), drawn by `DesignSurface` with `typing`
      (e2e TX03–TX06, 0071c35a)
- [x] 2. Typing: `typing.ts` + `useTyping.ts`, Enter / double click / Esc / press elsewhere, no handles, no turn place
      (e2e TX01, TX02, Enter and a double click)
- [x] 3. Text tool: click → 60 × 14 mm inside the page, drag draws; Body frame selected with the caret (e2e D16 Text
      tool)
- [x] 4. Scenarios TX01–TX06, the `text-frames` page and its notes; index pins (`kit-next-index.spec.ts` green)
- [x] 5. `e2e/kit-next-design-text.spec.ts` (10 tests green)

## Manual test scenarios

1. `#/full/text-frames?scenario=Selected`: 2 px line, eight handles, `+` over the corner handle.
2. Text tool, click on page 7: a 60 × 14 mm frame with the caret; type, Esc: selected with handles.

Manual QA: the agent's manual-qa drives the product editor, not the kit; both scenarios are walked by
`e2e/kit-next-design-text.spec.ts` (TX05; the Text tool click, typing, Esc) and `pnpm uikit:qa:quick` (63 passed).
