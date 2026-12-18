## Implementation

- [x] 1. Bar and tray read the show: `Skip`, modes and Preview off, no pages until the flight, no saving word; the tray's reading row from the making (`makingModel.ts`, `Bar.tsx`, `useTrayRun.ts`; tests `Bar.test.tsx`, `useTrayRun.test.ts`, `makingModel.test.ts`).
- [x] 2. The sample's `Skip` places the book at once; photos land on the sheet as read (`openSampleBook.ts`, `MakingHost.tsx`; tests `openSampleBook.test.ts`, `MakingHost.test.tsx`).
- [x] 3. Kit `book-making` toast above the tray (`MakingDemo.tsx`; e2e `kit-next-book-making.spec.ts` M316).
- [x] 4. e2e `polka-sample-making.spec.ts`: M312 Skip / Esc / press, M313 making state.

## Manual test scenarios

1. `?ui=polka`, `Try the sample trip`: `Skip` in the bar, Arrange / Design / Preview off, no page count, the tray reads `Reading photos`, the sheet fills one by one.
2. Press Esc mid-reading: within a second the whole book with its photos, `N pages`, `N of 91 placed`, the toast `91 photos from Thailand, summer 2026` above the tray.
3. Kit `#/full/book-making?scenario=Reading`, press `Skip`: the toast stands 26 px above the tray.

manual-qa (2026-12-18, two runs): 1–3 problem: expected editor-shell visible / observed missing — the harness stops at Start and cannot drive the kit (known limit), not a product defect. Covered instead by e2e, green locally at 1440 × 900: `polka-sample-making.spec.ts` M312 Skip / Escape / press (finished within 1 s), M313 making state (scenarios 1–2); `kit-next-book-making.spec.ts` M316 toast y 740 (scenario 3).
