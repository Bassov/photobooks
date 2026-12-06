## Implementation

- [ ] 1. `site/row.ts`: the 75 % rule, places, stops, shortest move, books in sight, wheel step
- [ ] 2. `site/shelf.ts`: the long layout (size from the room with the map, `byH` without it), the map's slot
- [ ] 3. `site/shelf.ts`: books made only in sight, removed 400 ms after leaving; fit / strip / pile make all
- [ ] 4. `site/shelf.ts`: picks, ← →, Home, End through the springs; the wheel at once with stops; Ctrl+wheel left alone
- [ ] 5. Scenarios SH06 `30 books`, SH07 `100 books`
- [ ] 6. `e2e/kit-next-shelf-long-row.spec.ts`

## Manual test scenarios

1. `#/full/personal-site?scenario=100%20books` at 1440 × 900: Ruby from x 150, the row cut at the right edge; wheel down moves the row left at once and stops at the end; End then Home.
2. `#/full/personal-site?scenario=30%20books`: long, arriving the same; `12 books` still fits.
