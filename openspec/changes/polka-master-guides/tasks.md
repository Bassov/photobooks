## Implementation

- [ ] 1. `useGuideItem.ts` (+ test): master guide lookup, menu store, Override / Hide, capture `contextmenu` and Ctrl / ⌘ Shift `pointerdown`.
- [ ] 2. `GuideItems.tsx` (+ test) and `ItemMenuAt` taking its action; mount in `design/slots/MasterItems.tsx`.
- [ ] 3. `e2e/polka-master-guides.spec.ts`: I5, I7, I9 guide part.

## Manual test scenarios

1. A master guide on a spread in Design: drag → `Guide locked`; right click → Override → drag moves it; Hide → toast with Undo; Ctrl Shift drag moves at once.
