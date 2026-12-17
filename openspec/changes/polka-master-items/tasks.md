## Implementation

- [x] 1. `itemsModel.ts` + test: items, names, sides, numbers off.
- [x] 2. `changedHeader.ts` + test.
- [x] 3. `useItemMenu.ts` + test: menu rows, Override / Hide / Reset / Edit text, toast and status sentences.
- [x] 4. `ItemsLayer.tsx` + `items.css` + test; `design/slots/MasterItems.tsx` renders it; Ctrl Shift press, copy press
      and Del.
- [x] 5. `stepWords.ts`: the three words.
- [x] 6. `e2e/polka-master-items.spec.ts`: I1, I2, I3, I6, I8, I9 (P33a part).

## Manual test scenarios

1. Design on a spread of master A with a running head and page numbers: dashed lines and `A` tags; hover ink line.
   - problem (harness entry, not reached): `pnpm agent manual-qa` times out on `start-session` (the welcome header
     intercepts the pointer). Not run by hand. Covered by e2e `I1` + `I3` in `e2e/polka-master-items.spec.ts`
     (passed locally, also in `test:e2e:changed:quiet`).
2. Right click the head: two rows; Override picks the copy, tag `changed from master A`; Ctrl Z twice is clean.
   - problem (harness entry, not reached), as above. Covered by e2e `I2` + `I9` (passed locally).
3. Hide a page number: toast with `Undo`; `Undo` brings it back.
   - problem (harness entry, not reached), as above. Covered by e2e `I1` (Hide toast + Undo) and unit
     `useItemMenu.test.ts` (passed).

ui-review: pass (evidence: the e2e above). Low: the layer sits over the paper (z-index 1), so its dashed lines draw
over photos.
