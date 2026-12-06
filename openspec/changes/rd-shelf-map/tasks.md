## Implementation

- [x] 1. `site/map.ts` + `map.css`: ticks, frame, years, name; `frame` / `hand` / `over` (32e33297; e2e SH07, SH08)
- [x] 2. shelf.ts wide: the map in `.ps-top-r` while long, frame from the row, hover, click, drag, keys, ARIA (32e33297; e2e click/drag, keys)
- [x] 3. shelf.ts phone: the band under the strip while it scrolls, touch run selects; strip makes only spines in sight (32e33297; e2e SH11)
- [x] 4. Tablet rule (pile ≤ 8 books, else strip); `ShelfStart.place` / `over` (32e33297; e2e SH14, SH08)
- [x] 5. Scenarios SH08, SH11, SH14, hidden `Tablet upright, 9 books`; SH06/SH07 comments (32e33297)
- [x] 6. `e2e/kit-next-shelf-map.spec.ts`; long-row spec pin for the slot (32e33297)

## Manual test scenarios

1. `/uikit/next/#/full/personal-site?scenario=100%20books` at 1440 × 900: map under the count, hover names a book, click brings it, drag carries the row, Tab + → moves the hand.
2. `Phone, 100 books` at 390 × 844: a thumb run along the band under the strip changes the book above.

- OK 1: e2e `kit-next-shelf-map` SH07/SH08 (map, frame, name rects; hover lifts tick 60), click on tick 40, frame drag by 40 px (ten books, hand kept), keys → ← End Home Page Down, Tab to the row (agent manual-qa cannot drive kit pages; kit `uikit:qa:quick` 63/63).
- OK 2: e2e SH11, a CDP touch run over the band brings book 41 to hand with its spine in the strip's view.
