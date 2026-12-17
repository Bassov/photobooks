## Implementation

- [ ] 1. `text/usePicks.ts` (+ test): `pickPress` (click / Shift click / drag / double / triple, turned frames upright).
- [ ] 2. `text/useTextTool.ts`: the typed frame's press and its `mousedown` count go to `pickPress`; hooks in
      `useSizeWhileTyping` (+ `useTextTool.test.ts`).
- [ ] 3. `text/TypingField.tsx` + `usePicks.ts`: copy / cut as `{tag}`, a pasted `{tag}` as the part
      (+ `TypingField.test.tsx`).
- [ ] 4. `text/TypingLayer.tsx`: the engine's turned frame tagged `data-turned` for the kit's upright reading.
- [ ] 5. `text/useSizeWhileTyping.ts` (+ test): keys print nothing while a handle is held; Esc stays the size's.
- [ ] 6. `e2e/polka-design-text-picks.spec.ts`: X4, X5, X6.

## Manual test scenarios

1. Double click a word in a text frame in Design: the word's ground; triple click: the paragraph; drag over two lines.
2. Copy a pick holding a live part; paste in another field: `{date}`.
3. While typing, hold the S handle, type a letter, press Esc, let go: no letter, the size back, the caret still in.
