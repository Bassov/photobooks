## Implementation

- [ ] 1. Pick model and keys in `typing.ts` / `useTyping.ts` (+ unit tests).
- [ ] 2. `caretAt.ts` and the `DesignTable` `onText` path (DesignDemo, MasterSurface).
- [ ] 3. `pickRows.ts`, the ground in `TextFrame` / `PaperText` / `TextFrame.css`.
- [ ] 4. Scenarios TX13–TX19 and `parent-spreads` nn 12.
- [ ] 5. `e2e/kit-next-design-type-caret.spec.ts`.

## Manual test scenarios

1. `#/full/text-frames?scenario=Small frame, typing`: click between `Waimea,` and `9`, type `X`.
2. `#/full/text-frames?scenario=Typing`: Shift ← → the full stop grounded; Shift → → no ground.
3. `#/full/text-frames?scenario=Live part picked`: grounds under the caption; `X` replaces it.
