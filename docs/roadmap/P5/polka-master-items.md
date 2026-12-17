# polka-master-items

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-items
Status: done

## Scope

P33a of Designer Spec `rd-prod-w4` §8 (Musts I1, I2, I3, I6, I8 and the P33a part of I9), lane `master-items`, after
KM4, P30c, P31b, P23a and P26. UI ref: kit `master-items`. D8: no interface size, no 125/150 % checks. D9: book-page
fonts Inter, Lora; never raise missing Cyrillic.

- [x] `masters/items/itemsModel.ts` (+ test): the spread's master items (its master's texts and page numbers, then the
      spread's copies of them) at the engine's boxes, named `Page number`, `Running head` (a lone `{title}`) or
      `Text`, side by the page their middle stands on; a page number's copy is left out while the master's numbers
      are off.
- [x] `masters/items/ItemsLayer.tsx` (+ test) through `design/slots/MasterItems.tsx`: kit `MasterItem`
      (`words={false}`) at each box in `Layers`' `masters` slot; a click says `clickSentence` in the table's status
      line; Ctrl / ⌘ Shift press overrides and, past 3 px, moves the copy (copies first, then the master's items,
      through own frames); a press on a copy picks it and moves it; Del on a copy does nothing.
- [x] `masters/items/useItemMenu.ts` (+ test): the item menu (`master`: Override, Hide; `changed`: Edit text, Reset
      to master, Hide) on a right click and Shift F10; Override picks the copy and says `ownSentence`; Hide toasts
      `hiddenSentence` with `Undo`.
- [x] `masters/items/changedHeader.ts` (+ test): a changed item's panel header `Page 7, changed from master A`.
- [x] `frame/stepWords.ts`: `Change on this spread`, `Hide on this spread`, `Reset to master`.
- [x] `e2e/polka-master-items.spec.ts`: I1, I2, I3 (box within 0.5 px at Fit and 160 %), I6, I8, I9 (P33a part).
- **Browser check:** `?ui=polka&testLibrary`, a spread whose master has a running head and page numbers, `Design`:
  dashed lines and `A` tags; right click the head → `Override on this spread`; the copy is picked, tagged
  `changed from master A`.
