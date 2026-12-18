## Implementation

- [x] 1. `useGuideItem.ts` (+ test): master guide lookup, menu store, Override / Hide, capture `contextmenu` and Ctrl / ⌘ Shift `pointerdown`.
- [x] 2. `GuideItems.tsx` (+ test) and `ItemMenuAt` taking its action; mount in `design/slots/MasterItems.tsx`.
- [x] 3. `e2e/polka-master-guides.spec.ts`: I5, I7, I9 guide part.

## Manual test scenarios

1. A master guide on a spread in Design: drag → `Guide locked`; right click → Override → drag moves it; Hide → toast with Undo; Ctrl Shift drag moves at once.
   - manual-qa: blocked (`editor-shell` not visible; the harness stops at welcome). Covered in a real browser by
     `e2e/polka-master-guides.spec.ts` (5 passed locally): locked press status, menu Override / Hide + Undo,
     Ctrl Shift drag, copy on ruler hides, hidden guide paint + hit probe.
   - ui-review: OK — the menu is P33a's kit `ItemMenu` (`ItemMenuAt`, no new tokens or CSS); focus lands on the
     first row, Esc closes; status and toast are text, not colour. Keyboard path to a guide's menu (Shift F10) is
     P33b's, out of scope here.
