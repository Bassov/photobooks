## Implementation

- [x] 1. `{bookTitle}` in `resolveTemplate` (+ schema comment), unit tests (`src/core/text/resolveText.test.ts` "{bookTitle} (Polka’s Title, M347)").
- [x] 2. Polka `Title` part ⇄ `{bookTitle}` in `textModel.ts`, unit tests (`textModel.test.ts`, `TextPanel.test.tsx`).
- [x] 3. Masters: lone `{bookTitle}` is a running head (`changes.ts`, `itemsModel.ts`), unit tests (`changes.test.ts`, `itemsModel.test.ts` "M347").
- [x] 4. e2e: `Title` on a frame named to a photo prints the book's title (`e2e/polka-design-text-panel.spec.ts` "Title prints the book’s title, not the named photo’s own (M347)").

## Manual test scenarios

1. Design mode, a text frame whose `From photo` names a photo with its own title; insert `Title` from the text panel → the page shows the book's title, the field a `Title` chip.

- problem: manual-qa blocked at the welcome screen (`start-session` click intercepted by the welcome header), the known headless pattern; the scenario is covered by `e2e/polka-design-text-panel.spec.ts` "Title prints the book’s title, not the named photo’s own (M347)" (passed locally).
