## Decisions

1. The select's rows come from the book: `masterChoices(list)` (pure, `spreadPanel.ts`) maps `{ letter, name }` masters to `MasterChoice`; `SpreadPanel` feeds it the open book's `masterList` (`getSession().open`), else `masters/demo/masters.ts` `MASTERS`. The hard-coded one-row `MASTERS` of `spreadPanel.ts` goes.
2. `DesignSpread.master` widens from `"A" | null` to `string | null`, and `designSpreadOf` keeps the spread's real master, so a spread on B opens Design with its panel on B (it read `None` before, and leaving Design wrote `None` back).
3. The drawn spread follows the panel's master: the same master keeps the spread's items; another one in the walk takes `masterItemsOf(open, index, master)` (rd-book's paper: A's items, none for B). Two lines in `DesignDemo.tsx` (another lane's file; flagged in the PR).
4. `MASTER_GRID` gets B's grid (the numbers of `masters.ts` `GRID_B`; a unit test pins them equal; importing `masters.ts` from `spreadPanel.ts` would be an import cycle).
5. The Whole book tag needs nothing new: `withPanels` already writes the panel's master into `OpenBook.masters`.

## Touch-set & Test Plan

| Path                                             |
| ------------------------------------------------ |
| `uikit/next/src/design/demo/spreadPanel.ts`      |
| `uikit/next/src/design/demo/spreadPanel.test.ts` |
| `uikit/next/src/design/demo/FramePanel.tsx`      |
| `uikit/next/src/design/demo/DesignDemo.tsx`      |
| `uikit/next/src/design/demo/spreads.ts`          |
| `uikit/next/src/demo/book.ts`                    |
| `uikit/next/src/demo/book.test.ts`               |
| `e2e/kit-next-demo-fix-master-list.spec.ts`      |

- Reuse: `masters/demo/masters.ts` `MASTERS` / `GRID_B`, `withPanels`, `designSpreadOf`, `e2e/fixtures/demoWindow` `openDemo`, `paintProbe`.
- Unit: `masterChoices` rows and words; `withMaster(…, "B")` reads B's grid; `MASTER_GRID.B` equals `GRID_B`; `masterItemsOf` for B is empty, for A not; `designSpreadOf` keeps `B`.
- e2e: options A/B/None; B takes a running head's paint off (clipped screenshot); Whole book tag B; back in Design the select reads B; A brings the paint back.
