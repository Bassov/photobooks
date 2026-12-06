## Implementation

- [ ] 1. `site/map.ts` + `map.css`: ticks, frame, years, name; `update` / `over` / `show`
- [ ] 2. shelf.ts wide: the map in `.ps-top-r` while long, frame from the row, hover, click, drag, keys, ARIA
- [ ] 3. shelf.ts phone: the band under the strip while it scrolls, touch run selects; strip makes only spines in sight
- [ ] 4. Tablet rule (pile ≤ 8 books, else strip); `ShelfStart.place` / `over`
- [ ] 5. Scenarios SH08, SH11, SH14, hidden `Tablet upright, 9 books`; SH06/SH07 comments
- [ ] 6. `e2e/kit-next-shelf-map.spec.ts`; long-row spec pin for the slot

## Manual test scenarios

1. `/uikit/next/#/full/personal-site?scenario=100%20books` at 1440 × 900: map under the count, hover names a book, click brings it, drag carries the row, Tab + → moves the hand.
2. `Phone, 100 books` at 390 × 844: a thumb run along the band under the strip changes the book above.
