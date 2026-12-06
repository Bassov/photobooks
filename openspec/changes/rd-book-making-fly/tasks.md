## Implementation

- [x] 1. `demo/making.ts`: phase `fly`, `FLY` numbers, `flyStep`, `cellOrder`, `flightPlan`, `flyTotal` (35ba0f07; `kit-next-book-making-fly` BM03 hold)
- [x] 2. `Making`: the whole book's cells and waiting frames, flights in the fixed layer, unused to the tray (35ba0f07; BM03 plays on)
- [x] 3. `MakingDemo`: `fly` phase with `Flatplan` under the sheet, `Laying out 26 pages`, tray `placing` timers, end after `flyTotal` (35ba0f07; BM02 Sorting plays on into the flight)
- [x] 4. `Tray`: `placing` (count, 22 % / 70 % with the tick, unused as places, Fill off), `data-photo` on tiles (35ba0f07; BM03 hold, plays on)
- [x] 5. Scenarios BM03 `Into the book`, BM04 `Reduced motion` (35ba0f07)
- [x] 6. `e2e/kit-next-book-making-fly.spec.ts` (8 tests green)
- [x] 7. `Making`: reduced cross-fade, still / hold / resume, teardown (35ba0f07; BM04 tests, system reduced motion, key in flight)

## Manual test scenarios

1. `#/full/book-making?scenario=Into%20the%20book`: still, then the flight plays on to the whole book and the toast.
2. `#/full/book-making?scenario=Reduced%20motion`: the sheet fades into the whole book; nothing moves.
3. `#/full/book-making?scenario=Sorting`: the sort then the flight; a key mid-flight shows the whole book at once.

manual-qa: not run — agent manual-qa drives the product editor, not the kit; the three walks are the e2e tests `BM03 plays on`, `BM04 plays on`, `BM02 Sorting plays on into the flight`, `BM03 a key in flight` (all green), plus `pnpm uikit:qa:quick` 63/63.
