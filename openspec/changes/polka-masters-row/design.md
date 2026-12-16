## Decisions

1. `PlanHost` passes `mode={useMode()}` besides `above`: the kit `Plan` draws `above` only in Design (deviation from "nothing else"). No `tag={masterTag}` yet: a component file exporting a constant trips `react-refresh`, and an always-undefined prop is an untestable mutant; P31b adds the tag with its content.
2. Paper: the engine's `SpreadView` (`chrome="none"`, thumb) over the paint snapshot of the master's id (the store resolves parents; polka `usePaper` takes spreads only and `paper/**` is not this lane's), with kit `GridUnder` as its `under`, since the page fill would hide the kit grid.
3. Status sentences: kit `StatusLine` `pk-fp-status` portalled to `.pk-flatplan`'s parent for 2500 ms (the kit demo's way); `TableArea` is not edited.
4. Fold: `localStorage` `polka.mastersFolded.<bookId>`; the row is keyed by book. `New master` draws its cell at once (`flushSync`) and focuses it.
5. The row (mounted in Design) sends `moveParentPhotosToSpreads` on mount and whenever the masters change; the op is no step and a second run changes nothing.
6. A stored `Master <L>` reads `Untitled` (Spec §4). UI tokens: the kit `MastersRow`'s; none added; `ui-review` before push.

## Touch-set & Test Plan

| Path                                            | Why                   |
| ----------------------------------------------- | --------------------- |
| `src/polka/editor/slots/Masters.tsx`            | `MastersAbove`        |
| `src/polka/editor/slots/Masters.test.tsx`       | unit                  |
| `src/polka/editor/masters/mastersModel.ts`      | book → kit masters    |
| `src/polka/editor/masters/mastersModel.test.ts` | unit                  |
| `src/polka/editor/masters/rowActions.ts`        | the row's ops         |
| `src/polka/editor/masters/rowActions.test.ts`   | unit                  |
| `src/polka/editor/masters/RowHost.tsx`          | kit `MastersRow` host |
| `src/polka/editor/masters/RowHost.test.tsx`     | unit                  |
| `src/polka/editor/masters/state/fold.ts`        | fold per book         |
| `src/polka/editor/masters/state/fold.test.ts`   | unit                  |
| `src/polka/plan/PlanHost.tsx`                   | `mode`, `above`       |
| `e2e/polka-masters-row.spec.ts`                 | e2e                   |
| `docs/roadmap/P5/polka-masters-row.md`          | item scope            |

Tests: unit per module; e2e for M1–M3 (Arrange: no row; actions, toast Undo, keys, fold after reload, photos out) with paint probes.
