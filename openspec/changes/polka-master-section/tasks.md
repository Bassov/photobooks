## Implementation

- [x] 1. `masters/SectionHost.tsx` + unit test: kit `MasterSection` over the book's masters, the spread's master, a pick through `applyMaster`, `changes` empty; `masters/section.css` copies the kit's three Inspector.css rules for the Master row (as `grid/grid.css` does for Grid). Evidence: `SectionHost.test.tsx` (6), stryker 100 %.
- [x] 2. `design/panel/slots/Master.tsx` + unit test; `design/grid/SpreadPanel.tsx` renders it above the Grid section (`SpreadPanel.test.tsx` title pin moved). Evidence: `Master.test.tsx`, `SpreadPanel.test.tsx`.
- [x] 3. `e2e/polka-master-section.spec.ts`: T11, T7 through the section, grid source line, `default-master`; `polka-design-grid.spec.ts` I1 pins the kit's full section order. Evidence: 5/5 green; design-grid, master-tags(-missing), masters-row green.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a book, Design, nothing picked: the Spread panel shows Master (select + `Edit master`) above Grid; pick B: grid reads `From master` with B's numbers; pick `None`: `Edit master` off, grid `Custom`.
