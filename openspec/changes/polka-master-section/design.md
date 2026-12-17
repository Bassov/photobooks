## Decisions

1. `masters/SectionHost.tsx`: kit `MasterSection` over `rowMasters(book)` (keyed by letter) and `masterOf(book, spread)`; a pick calls `applyMaster` as is (the tag's function: one step, its toast rule). `changes` empty until P33b.
2. `Edit master` (deviation, PR body): P32a's `openMaster` is not on main. The kit turns the button off only with `None` and has no reason text (`MasterSection.tsx`: `isDisabled={master === null}`), so with a master it reads on and does nothing, as the tag's `Edit master A` does today.
3. `design/panel/slots/Master.tsx` → `SectionHost`; `SpreadPanel.tsx` renders it above Grid (the kit's order). The grid source already reads the real master (`spreadGridPanel`), so no change there.
4. UI: no new tokens; the kit `MasterSection` sizes (select 170 × 28, button 90 × 28) are the contract; skill `ui-review` before push.

## Touch-set & Test Plan

| Path                                                  | Why                        |
| ----------------------------------------------------- | -------------------------- |
| `src/polka/editor/masters/SectionHost.tsx`            | host                       |
| `src/polka/editor/masters/SectionHost.test.tsx`       | unit                       |
| `src/polka/editor/design/panel/slots/Master.tsx`      | slot                       |
| `src/polka/editor/design/panel/slots/Master.test.tsx` | unit                       |
| `src/polka/editor/design/grid/SpreadPanel.tsx`        | render line                |
| `src/polka/editor/design/grid/SpreadPanel.test.tsx`   | title pin                  |
| `src/polka/editor/masters/section.css`                | kit's Master row rules     |
| `e2e/polka-master-section.spec.ts`                    | e2e                        |
| `e2e/polka-design-grid.spec.ts`                       | I1 title pin               |
| `docs/roadmap/P5/polka-master-section.md`             | item                       |
| `docs/roadmap.md`                                     | index line (already added) |

Tests: unit for options, pick, `None`, gone spread; e2e for T11 vs kit, pick = tag pick, T7, the grid source line and `default-master`.
