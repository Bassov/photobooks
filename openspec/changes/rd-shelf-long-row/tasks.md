## Implementation

- [x] 1. `site/row.ts`: the 75 % rule, places, stops, shortest move, books in sight, wheel step (eec2959d)
- [x] 2. `site/shelf.ts`: the long layout (size from the room with the map, `byH` without it), the map's slot (eec2959d; e2e SH07 / SH06 numbers)
- [x] 3. `site/shelf.ts`: books made only in sight, removed 400 ms after leaving; fit / strip / pile make all (eec2959d; e2e books made < 100, `kit-next-shelf-row` / `-phone` green)
- [x] 4. `site/shelf.ts`: picks, ← →, Home, End through the springs; the wheel at once with stops; Ctrl+wheel left alone (eec2959d; e2e wheel, pick, End → Home, reduced motion)
- [x] 5. Scenarios SH06 `30 books`, SH07 `100 books` (eec2959d)
- [x] 6. `e2e/kit-next-shelf-long-row.spec.ts` (eec2959d; 8 passed)

## Manual test scenarios

1. `#/full/personal-site?scenario=100%20books` at 1440 × 900: Ruby from x 150, the row cut at the right edge; wheel down moves the row left at once and stops at the end; End then Home.
2. `#/full/personal-site?scenario=30%20books`: long, arriving the same; `12 books` still fits.

OK (by e2e, kit-only: the agent manual-qa drives the product's editor, not the kit): scenario 1 = `kit-next-shelf-long-row` SH07 tests (arrival numbers, edge paint, wheel within one frame and its stops, End then Home); scenario 2 = SH06 test and `kit-next-shelf-row` SH05. `pnpm uikit:qa:quick` 63 passed.
