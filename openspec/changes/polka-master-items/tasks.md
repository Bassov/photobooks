## Implementation

- [ ] 1. `itemsModel.ts` + test: items, names, sides, numbers off.
- [ ] 2. `changedHeader.ts` + test.
- [ ] 3. `useItemMenu.ts` + test: menu rows, Override / Hide / Reset / Edit text, toast and status sentences.
- [ ] 4. `ItemsLayer.tsx` + `items.css` + test; `design/slots/MasterItems.tsx` renders it; Ctrl Shift press, copy press
      and Del.
- [ ] 5. `stepWords.ts`: the three words.
- [ ] 6. `e2e/polka-master-items.spec.ts`: I1, I2, I3, I6, I8, I9 (P33a part).

## Manual test scenarios

1. Design on a spread of master A with a running head and page numbers: dashed lines and `A` tags; hover ink line.
2. Right click the head: two rows; Override picks the copy, tag `changed from master A`; Ctrl Z twice is clean.
3. Hide a page number: toast with `Undo`; `Undo` brings it back.
