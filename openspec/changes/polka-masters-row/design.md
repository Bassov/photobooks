## Decisions

1. `PlanHost` passes `mode={useMode()}` besides `above` / `tag`: the kit `Plan` draws `above` only in Design (deviation from "nothing else").
2. Paper: polka `Paper` (thumb) of the master's id (the paint store resolves parents), on a plain box, with kit `GridUnder` as the engine's `under`, since the engine's page fill would hide the kit grid.
3. Status sentences: kit `StatusLine` `pk-fp-status` portalled to `.pk-flatplan`'s parent for 2500 ms (the kit demo's way); `TableArea` is not edited.
4. Fold: `localStorage` `polka.mastersFolded.<bookId>`; the row is keyed by book.
5. `MastersAbove` (mounted with the whole book) sends `moveParentPhotosToSpreads` when a master holds a photo frame; the op is no step and a second run finds none.
6. A stored `Master <L>` reads `Untitled` (Spec §4). UI tokens: the kit `MastersRow`'s; none added; `ui-review` before push.

## Touch-set & Test Plan

| Path                                            | Why                         |
| ----------------------------------------------- | --------------------------- |
| `src/polka/editor/slots/Masters.tsx`            | `MastersAbove`, `masterTag` |
| `src/polka/editor/slots/Masters.test.tsx`       | unit                        |
| `src/polka/editor/masters/mastersModel.ts`      | book → kit masters          |
| `src/polka/editor/masters/mastersModel.test.ts` | unit                        |
| `src/polka/editor/masters/rowActions.ts`        | the row's ops               |
| `src/polka/editor/masters/rowActions.test.ts`   | unit                        |
| `src/polka/editor/masters/RowHost.tsx`          | kit `MastersRow` host       |
| `src/polka/editor/masters/RowHost.test.tsx`     | unit                        |
| `src/polka/editor/masters/state/fold.ts`        | fold per book               |
| `src/polka/editor/masters/state/fold.test.ts`   | unit                        |
| `src/polka/plan/PlanHost.tsx`                   | `mode`, `above`, `tag`      |
| `e2e/polka-masters-row.spec.ts`                 | e2e                         |
| `docs/roadmap/P5/polka-masters-row.md`          | item scope                  |

Tests: unit per module; e2e for M1–M3 (Arrange: no row; empty → `New master` alone; actions, toast Undo, keys, fold after reload, photos out) with paint probes.
