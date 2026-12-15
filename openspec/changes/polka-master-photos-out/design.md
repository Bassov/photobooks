## Decisions

1. `parentPhotosToSpreads(book)` in `parentSpreads.ts`: per spread whose resolved parent has photo frames (non-text, empty too), visible originals and photo copies, stable-sorted by `z` as the parent layer paints them, become own frames beneath the own frames via `beneathOwn` (shared with `keepOverridesAsOwn`). The painters put every own frame above the whole parent layer, so pixels hold while no remaining parent item sat above a moved photo. Photo hidden ids and copies leave `parentOverrides`; the rest stays. Taken or anchored ids are renamed.
2. Template tie: `realign` over the spreads that gained frames; one it changes drops `templateId`, one it leaves alone keeps it.
3. Op `moveParentPhotosToSpreads`. History: `keepsHistory` fact; `clearsHistory(op)` gates `bookStore.dispatchBookOp`'s empty-history branch.
4. No parent photos → the same book (a second run is a no-op).

## Touch-set & Test Plan

| File                                  | Why                                      |
| ------------------------------------- | ---------------------------------------- |
| `src/core/parentSpreads.ts`           | the function, `beneathOwn`               |
| `src/core/ops/applyBookOp.ts`         | the op                                   |
| `src/core/index.ts`                   | export                                   |
| `src/editor/bookHistory.ts`           | no step, `clearsHistory`                 |
| `src/editor/bookStore.ts`             | reads `clearsHistory`                    |
| `src/polka/editor/frame/stepWords.ts` | one `null` line (full record, typecheck) |

- Tests: `src/core/parentSpreads.photos.test.ts` (unit per rule; PBT "paints every spread the same", PBT "no parent photos unchanged"), `bookHistoryOps.test.ts`, `bookStore.history.test.ts`, `stepWords.test.ts`. e2e: none (no caller).
