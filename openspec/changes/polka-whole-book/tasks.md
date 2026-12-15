## Implementation

- [x] 1. `kitBook.ts` door line `Flatplan/Plan` (main's P12 brought `PaperBox`, `Slot`), `BOOK_MODULES` entry in
      `check-polka-tree.mjs`, `kitBook.test.ts` count; kit `Plan` / `FlatplanCell` / `InsertLine` optional props take
      `| undefined` (types only) so the app's `exactOptionalPropertyTypes` passes.
- [x] 2. `plan/planCells.ts`: P11a's cells → the kit's `PlanCell[]` (number keys, single-page sides, reused objects) + tests
      (`planCells.test.ts`, Stryker in place 100 %).
- [x] 3. `plan/spreadActions.ts`: menu rows → ops, refused Delete, toast `Pages <label> deleted` + `Undo` + tests
      (`spreadActions.test.ts`).
- [x] 4. `plan/planKeys.ts`: Alt ↑↓ → `moveSpread` by `altArrowTarget`, the kit's sentence + tests (`planKeys.test.ts`,
      Stryker in place 100 %).
- [x] 5. `plan/PlanHost.tsx` + `slots/Plan.tsx`: kit `Plan` with `Paper` (thumb, windowed), `TileCover`, endpapers;
      `view.open` + render test (`PlanHost.test.tsx`).
- [x] 6. `e2e/polka-whole-book.spec.ts`: B1–B4, B7, B8 (8 passed locally on a vite build without `tsc -b`).

## Manual test scenarios

1. `?ui=polka&testLibrary`, 20 pages: whole book shows Cover, Endpaper, spreads `1` … `20`; "…" Delete on `6–7` →
   toast, Undo restores; Alt ↓ moves a spread with the status line; Enter opens it.
