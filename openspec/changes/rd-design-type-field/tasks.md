## Implementation

- [x] 1. `useTyping`: focus into `.pk-insp-area` ends typing; typing start takes the selection out of the field
      (b00253a2; e2e `kit-next-design-type-field` TX13 tests).
- [x] 2. `TextSection`: chips `data-picked` on `selectionchange` while focused, off on blur; `fieldPick` on mount
      (b00253a2; e2e TX20 tests).
- [x] 3. `Inspector.css`: Spec 1.6 `::selection`, chip `position: relative`, `[data-picked]::after` (b00253a2; e2e
      TX20 computed style + pixels).
- [x] 4. `TextStart.fieldPick` through `TextPanel`; TX20 `Field: a part picked` in `02-text-inspector.ts` (b00253a2).
- [x] 5. `e2e/kit-next-design-type-field.spec.ts`: TX20 numbers, `::selection` colour, paint; TX13 field ↔ page
      (4 passed; D26–D29 + `kit-next-design-text` 53 passed).

## Manual test scenarios

1. `#/full/text-frames` TX20: field focused, `Caption` chip grounded, no caret / ground on the page.
2. TX13: click in the field → page pick and caret gone, frame selected; double click on the words → caret on the page.

- OK (kit-only: agent manual-qa drives the prod editor, not the kit) 1 — Playwright at 1440 × 900 in
  `kit-next-design-type-field` TX20: field focused, edge `1.5px inset` ink, chip `::after` 56 × 22 at 8, 7, ground
  pixels = ink 16 % over the field and the chip, page pixels at TX13's ground = paper, 8 handles.
- OK 2 — `kit-next-design-type-field` TX13: after the field click 0 carets, 0 grounds, 1 selected outline; after the
  double click 1 caret, the field blurred, the selection out of it, no `data-picked`.
- OK kit `uikit:qa:quick` 63 passed / 0 failed; lane `e2e/kit e2e/design-r e2e/cover-stage e2e/a5-fit` 2437 passed.
