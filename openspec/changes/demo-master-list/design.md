## Decisions

1. The select's rows come from the book: `masterChoices(list)` (pure, `spreadPanel.ts`) maps `{ letter, name }` masters to `MasterChoice`; `SpreadPanel` feeds it the open book's `masterList`, else `masters/demo/masters.ts` `MASTERS`. The one-row `MASTERS` of `spreadPanel.ts` goes.
2. `DesignSpread.master` widens to `string | null` and `designSpreadOf` keeps the real master, so a spread on B reopens Design on B (it read `None`, and leaving wrote `None` back).
3. The drawn spread follows the panel's master: the same master keeps the spread's items; another one in the walk takes `masterItemsOf(open, index, master)` (A's items, none for B). A small change in `DesignDemo.tsx`.
4. `MASTER_GRID` gets B's grid (`GRID_B`'s numbers, pinned equal by a unit test; importing `masters.ts` here would be a cycle).
5. Whole book tag: nothing new, `withPanels` already writes the panel's master to `OpenBook.masters`.
6. No new UI tokens or primitives: reuses `MasterSection`'s select.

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

- Unit: `masterChoices` rows and words; B's grid; `masterItemsOf` for A and B; `designSpreadOf` keeps B.
- e2e: options A/B/None; B takes a running head's paint off; Whole book tag B; Design reopens on B; A brings the paint back.
