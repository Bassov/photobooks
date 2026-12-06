## Implementation

- [ ] 1. `demo/making.ts`: phase `fly`, `FLY` numbers, `flyStep`, `cellOrder`, `flightPlan`, `flyTotal`
- [ ] 2. `Making`: the whole book's cells and waiting frames, flights in the fixed layer, unused to the tray
- [ ] 7. `Making`: reduced cross-fade, still / hold / resume, teardown
- [ ] 3. `MakingDemo`: `fly` phase with `Flatplan` under the sheet, `Laying out 26 pages`, tray `placing` timers, end after `flyTotal`
- [ ] 4. `Tray`: `placing` (count, 22 % / 70 % with the tick, unused as places, Fill off), `data-photo` on tiles
- [ ] 5. Scenarios BM03 `Into the book`, BM04 `Reduced motion`
- [ ] 6. `e2e/kit-next-book-making-fly.spec.ts`

## Manual test scenarios

1. `#/full/book-making?scenario=Into%20the%20book`: still, then the flight plays on to the whole book and the toast.
2. `#/full/book-making?scenario=Reduced%20motion`: the sheet fades into the whole book; nothing moves.
3. `#/full/book-making?scenario=Sorting`: the sort then the flight; a key mid-flight shows the whole book at once.
