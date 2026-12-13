# craft-op-table

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item craft-op-table
Status: done

Craft review step 2 (comment 5): every undoable document operation has an undo label, pinned by a test, and the per-op history facts in `bookHistory.ts` live in one exhaustive table, so a new op that forgets them fails to compile.

## Scope

- [ ] Labels: the undoable ops that fell back to "Edit" (`applyCustomLayout`, `setSpreadBackground`, `setSpreadParent`, `addParent`, `renameParent`, `removeParent`, `setDefaultParent`) get a label in `bookHistory.ts` (masters ops say "master"); dispatchers unchanged.
- [ ] A unit test walks every `BookOp['type']` and asserts an undoable op gets a label other than the generic "Edit".
- [ ] One table: `isUndoableOp`, `OP_LABELS`, the special cases in `opLabel` and `coalesceKey` become one full `Record` over `BookOp['type']` (no `Partial`, no `default:`); every existing op keeps its undoability, label and coalescing; `bookHistory.test.ts` unchanged and green.
- **Browser check:** none (labels show in the undo tooltip; covered by unit tests and changed e2e).

## Done when

- Ops recorded as plain "Edit": 7 before → 0 after.
- The new test covers all 78 `BookOp['type']` members; a dummy op type without a table entry fails `pnpm typecheck`.
- `pnpm check:fast` and `pnpm test:e2e:changed:quiet` green.
