## Implementation

- [x] 1. `demo/joins.ts` `finish`, `keepFinish`, `show`; `demo/book.ts` `checkOf`; unit tests (`joins.test.ts`
      "Finish's joins of the walk", `book.test.ts` "checks the book as Finish lists it")
- [x] 2. `FinishDemo` / `UploadsHost` / `FinishCards` / `state.ts`: `under`, `onShown`, live `check` / `title` /
      `facts`, the walk's joins and notes (props and callbacks only)
- [x] 3. `BookDemo` `finish` / `toasts` props; `BookPart` mounts the book frame under the sheet
- [x] 4. `e2e/kit-next-demo-finish.spec.ts` (8 tests green; `kit-next-finish-*`, `kit-next-book-*`,
      `kit-next-demo-*`: 308 passed)

## Manual test scenarios

1. `#/demo?scenario=Whole%20book`: bar `Finish` → sheet over the whole book, row `1 empty frame on page 8`; `Show`
   → pages 7–8 in Arrange; fill the frame from the tray; `Finish` → the row gone; close → Spread.

- OK (walked by `e2e/kit-next-demo-finish.spec.ts` "show + stays one" and "finish"; agent manual-qa cannot drive
  the kit's `#/demo`, so the kit QA `uikit:qa:quick` 63 passed and the e2e walk stand in)
