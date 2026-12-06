## Implementation

- [x] 1. `cover/demo/text.ts`: places, words, `lightText`, `useCoverText` (draft, keep, restore, history for the top bar) — CV15 Undo / Redo in `e2e/kit-next-cover-text.spec.ts`
- [x] 2. `cover/CoverText/` component and CSS (rest, hover, typed, empty, caret, ring, light tone) — CV13, CV14, CV36
- [x] 3. Hook-up: `CoverFace` slot, `CoverSet`, `CoverDemo` (`CoverStart.text`, `colour`, bar history) — CV16 (no words in the cells)
- [x] 4. Scenarios CV13–CV16, CV36 — `scenarios/cover-editor/13-cover-text.ts`
- [x] 5. `e2e/kit-next-cover-text.spec.ts` — 5 passed; `kit-next-cover-*`, `kit-next-pages` 53 passed

## Manual test scenarios

1. `#/full/cover-editor?scenario=Cover`: hover the back's text, click, type, Esc; click, type, Enter; Undo in the top bar.
2. `Empty text places`: `Add a title`, `Add text on the back` at 55 %; `Whole book` cells show no placeholder.
3. `Dark colour: text typed`: the light box and the caret on the near-black.

OK 1–3: walked by real pointer, keys and Tab in `e2e/kit-next-cover-text.spec.ts` (5 passed, paint probes on the box line and the caret); `pnpm uikit:qa:quick` 63 passed. `pnpm agent manual-qa` drives the product editor, not the kit (kit-only item): not run.
OK ui-review: tokens only, keyboard path and labels, rest / hover / focus / typed / empty states; low: the caret does not blink (Studio still).
