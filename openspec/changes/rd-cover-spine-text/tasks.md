## Implementation

- [x] 1. `cover.ts` `spine` + `spineText`; `text.ts` spine place (draft, keep, Esc, Undo step); `CoverDemo` keeps the spine on picks — `e2e/kit-next-cover-spine-text.spec.ts` CV17
- [x] 2. `cover/SpineField/` `Spine` (hover, typed, dark pair, ring, cut) and `SpineField` on `CaptionField`; `CoverSet` renders them — CV17, CV44, CV45 tests
- [x] 3. Scenarios CV17, CV44, CV45 — `scenarios/cover-editor/17-cover-spine-text.ts`
- [x] 4. `e2e/kit-next-cover-spine-text.spec.ts` — 4 passed locally

## Manual test scenarios

1. `Cover`: hover the spine (thin inset line); click it (field over the front, 2 px ink line); type `X` (the spine shows it); Esc (old text back); click, type, Enter (kept); Undo (old text back). Then type in the title after an edit: the spine does not change.
2. `Dark colour: spine typed`: the ink line outside and the light line inside the spine; pick the green: the field stays open, the ink line alone.
