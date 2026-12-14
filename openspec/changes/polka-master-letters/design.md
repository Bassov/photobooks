## Decisions

1. `letter` is optional, capitals only (`/^[A-Z]+$/`); absent reads by place in `book.parents` (A, B, …). A parent not in the list reads the place after the last.
2. Letters count like spreadsheet columns (kit `nextLetter`): `nextParentLetter` = highest read value + 1, so a deleted letter is never reused while a higher one stays.
3. `addParent(book, id?, { name?, letter? })`: `letter: true` first stores every parent's read letter, then gives the new one `nextParentLetter(book)`; `name` replaces `Master <x>` as given. A taken id still leaves the book.
4. `removeParent(book, id, to?)`: `to: 'default'` drops the stored `parentId` (the spread follows the default; None without one) and stores letters read before the delete; copies become own frames through `keepOverridesOnParentChange` as today.
5. No `parentDisplayName` in core: the Spec places `Untitled` in the new tree.
6. No history change: `bookHistory.ts` and `stepWords.ts` key by op type.

## Touch-set & Test Plan

| File                                      | Why                 |
| ----------------------------------------- | ------------------- |
| `src/core/schema.ts`                      | `parent.letter`     |
| `src/core/parentSpreads.ts`               | letters, op options |
| `src/core/ops/applyBookOp.ts`             | op fields           |
| `src/core/index.ts`                       | exports             |
| `src/core/parentSpreads.letters.test.ts`  | unit C1–C3 + 2 PBT  |
| `openspec/specs/book-core/spec.md`        | delta (via archive) |
| `docs/roadmap/P5/polka-master-letters.md` | item stub filled    |

- Reuse: `keepOverridesOnParentChange`, `realignResolvedGrids`, `omitKey`.
- Tests: unit (letters, Z→AA, parse rejects lower case, add/remove with and without fields); PBT: old-form op sequences store no letter and keep the old shapes; `to: 'default'` keeps every other letter. e2e: none (no UI).
