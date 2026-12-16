## Decisions

1. One apply path (`applyMaster` in `masters/useApplyMaster.ts`) for a pick, a drop and P31c's select: counts
   copies (frames + guides), `setSpreadParent`, toast only when n > 0.
2. `masterTag(i, pages)` draws kit `TagMenu` per spread; the kit's `Plan` calls `tag` only in Design, so Arrange has
   no tag. Tags are drawn for every spread cell (the label row's layout, T8); T9's B6 numbers measure the cost.
3. `CarryHost` replaces `RowHost` in `MastersAbove`: kit `useMasterCarry` + `CarriedMaster`, the row's `source` and
   `onCarry` through `RowHost`; no keys, no op on Esc.
4. The take line is held back: `FlatplanTakeContext` has no door, and a door line needs `check-polka-tree.mjs`.
5. UI: kit parts only (`TagMenu`, `CarriedMaster`, `MastersRow`); no new tokens; skill `ui-review` before push.

## Touch-set & Test Plan

| path                                              | why                                            |
| ------------------------------------------------- | ---------------------------------------------- |
| `src/polka/editor/masters/useApplyMaster.ts`      | one apply function                             |
| `src/polka/editor/masters/useApplyMaster.test.ts` | unit                                           |
| `src/polka/editor/masters/TagHost.tsx`            | tag + menu                                     |
| `src/polka/editor/masters/TagHost.test.tsx`       | unit                                           |
| `src/polka/editor/masters/CarryHost.tsx`          | carry, the row's source, carried paper         |
| `src/polka/editor/masters/CarryHost.test.tsx`     | unit                                           |
| `src/polka/editor/masters/RowHost.tsx`            | export `MasterThumb`; `source`, `onCarry`      |
| `src/polka/editor/slots/Masters.tsx`              | `masterTag`; `CarryHost` in place of `RowHost` |
| `src/polka/editor/slots/Masters.test.tsx`         | unit                                           |
| `src/polka/plan/PlanHost.tsx`                     | `tag={masterTag}` (the missing P11b line)      |
| `e2e/polka-master-tags.spec.ts`                   | T4, T6–T9 with paint checks                    |
