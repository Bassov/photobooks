## Implementation

- [x] 1. `book/types.ts` (`Frame`, `Layout`, `PageSide`, `Gap`, `PlanCell`); demo re-exports; `MOVE_MS` → `take.ts`.
      Evidence: `Plan.test.ts` "the moved helpers"; `pnpm uikit:typecheck`.
- [x] 2. `FlatplanCell` note and endpaper picture by props; `noteTip.ts`, `endpapers.ts` own constant and types.
      Evidence: `Plan.test.ts` "gives the cover's note to the Cover cell only".
- [x] 3. `Flatplan/Plan.tsx` over cells with slots; `Flatplan.tsx` the sample book's wrapper. Evidence: kit flatplan
      e2e (13 specs, 115 tests) unedited; `Plan.test.ts` "Flatplan: the sample book through Plan".
- [x] 4. `Plan.test.ts`: slots per cell kind, notes, `shuffleOff`, memo per cell, no-spread endpapers.

## Manual test scenarios

N/A: no pixel change; the kit flatplan e2e specs run unedited.
