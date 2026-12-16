## Implementation

- [x] 1. `TextFrame.tsx` door-ready: no `demo/` imports, `spreadMm` prop, `titleLines(hMm, spreadMm)` + test
      (`TextFrame.test.ts` "counts from the spread it is given"; 776818bd).
- [x] 2. Strict-tsc conditional spreads in `TextFrame.tsx`, `design/typing.ts`, `MasterPaper.tsx`, `MastersRow.tsx`
      (`pnpm typecheck` green; 776818bd).
- [x] 3. Design door: `DESIGN_MODULES` + `kitDesign.ts` lines (types, turn, typing, GridUnder, TextFrame and its
      modules); `PaperText` in `DESIGN_ALLOW_MODULES`; `kitDesign.test.ts` glob group (776818bd).
- [x] 4. Masters door: held-back parts that pass move to `MASTERS_MODULES` + `kitMasters.ts`; the paper's type in
      the Masters allow list; remaining reasons updated; `kitMasters.test.ts` (776818bd).
- [x] 5. `check-polka-tree.test.mjs`: new design and masters cases (776818bd).

## Manual test scenarios

N/A: no UI change; nothing in the product imports the new door lines.
