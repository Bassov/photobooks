## Implementation

- [ ] 1. `useTyping`: focus into `.pk-insp-area` ends typing; typing start takes the selection out of the field.
- [ ] 2. `TextSection`: chips `data-picked` on `selectionchange` while focused, off on blur; `fieldPick` on mount.
- [ ] 3. `Inspector.css`: Spec 1.6 `::selection`, chip `position: relative`, `[data-picked]::after`.
- [ ] 4. `TextStart.fieldPick` through `TextPanel`; TX20 `Field: a part picked` in `02-text-inspector.ts`.
- [ ] 5. `e2e/kit-next-design-type-field.spec.ts`: TX20 numbers, `::selection` colour, paint; TX13 field ↔ page.

## Manual test scenarios

1. `#/full/text-frames` TX20: field focused, `Caption` chip grounded, no caret / ground on the page.
2. TX13: click in the field → page pick and caret gone, frame selected; double click on the words → caret on the page.
