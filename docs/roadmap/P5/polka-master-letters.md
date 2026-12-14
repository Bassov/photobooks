# polka-master-letters

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-letters
Status: done

## Scope

- [x] P30a (rd-prod-w4 §4, engine prep, no UI): `parent.letter?` in `src/core/schema.ts`; `parentLetter(book, parent)` (stored, else by place A, B, …) and `nextParentLetter(book)` (after the highest; `Z` → `AA`) in `src/core/parentSpreads.ts`; op `addParent { id?, name?, letter?: true }` and `removeParent { parentId, to?: "default" }` in `src/core/ops/applyBookOp.ts`; exports in `src/core/index.ts`. Without the new fields every op result equals today's (property test).
- **Browser check:** N/A (engine only; the old tree sends neither field).

## Done when

New fields work per the Spec with unit tests (C1–C3) and a property test for old-tree results; `pnpm typecheck`, touched tests, `pnpm deps`, `pnpm knip` green; stryker-diff holds its threshold.
