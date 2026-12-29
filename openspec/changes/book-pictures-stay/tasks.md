## Implementation

- [x] 1. A cell the 320 px thumb covers asks for no 1280 / 2560 step and asks for its thumbs (`usePaper.test.ts`, `Paper.test.tsx`; commit 46a06324).
- [x] 2. The open book's thumbs stay past the tray's, with stable URLs (`thumbCache.test.ts` "the open book’s photos"; 46a06324).
- [x] 3. Sharp pictures bounded in bytes; a held one never leaves for a free one (`tierCache.test.ts`, `objectUrlLru.test.ts`; 46a06324).
- [x] 4. Whole book reads thumbs one window ahead (`planWindow.test.ts`, `PlanHost.test.tsx`; 46a06324).
- [x] 5. e2e: 120 pages, 300 and 5,000 photos, down and up twice (`e2e/polka-book-pictures-stay.spec.ts`; red on main: 63 sharp jobs on the second pass).

## Manual test scenarios

1. A 120-page book of 12 MP photos: scroll the whole book twice with the wheel, open a spread, come back; pictures stay, none blink (stage-9 walk; result in the PR body).
