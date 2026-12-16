## Decisions

1. `plan/useSpreadCarry.ts` mirrors the kit hook over the book store: a drop is one `moveSpread` with `toIndex = at > index ? at - 1 : at` (one undo step).
2. Ends rule as pure exports: `carries(index, count)` (not first, not last), `takes(at, index, count)` (1 ≤ at ≤ count − 1, not beside its own place). The product's ends are pairs until P11d (no `data-side`), so nothing reads it.
3. `spreadGapAt(grid, lead, count, x, y)`: the kit's `gapAt` geometry with the lead cells as a parameter, so the line rect equals the kit's.
4. `plan/CarriedSpread.tsx`: stand-in for the kit part, class `pk-spreadhand`, the kit sheet's rules copied inline from tokens of `docs/design.md` / `uikit/src/styles/tokens.css`; the product `Paper` (thumb) inside.
5. Carry in Arrange only. `ui-review` runs on the carry UI.

## Touch-set & Test Plan

| File                                    | Why           |
| --------------------------------------- | ------------- |
| `src/polka/plan/useSpreadCarry.ts`      | hook + rules  |
| `src/polka/plan/useSpreadCarry.test.ts` | unit          |
| `src/polka/plan/CarriedSpread.tsx`      | hand stand-in |
| `src/polka/plan/CarriedSpread.test.tsx` | unit          |
| `src/polka/plan/PlanHost.tsx`           | wiring        |
| `e2e/polka-whole-book-carry.spec.ts`    | B5            |
| `e2e/polka-whole-book-perf.spec.ts`     | B6            |

- Reuse: kit `Plan` carry props + `InsertLine`, product `Paper`, `dispatchBookOp`.
- Unit: rules, `spreadGapAt` on stubbed rects, the hook with pointer events.
- e2e: B5 rects vs the kit within 0.5 px + line paint; B6 scroll budget.
