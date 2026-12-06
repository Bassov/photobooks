## Implementation

- [x] 1. `shelf/site/shelf.ts` + `shelf.css`: the row form of the Studio's shelf under `.pk-site` (box rule, keys on the root, no address)
- [x] 2. `shelf/Site/Site.tsx` + `SiteMount.tsx`: lazy component, set name, `start`, `hold`
- [x] 3. Scenarios SH01, SH03–SH05, SH15, SH16, SH20, SH21 in `shelf/scenarios/personal-site/`; `pages/rd-shelf.ts` builds `personal-site` from them
- [x] 4. `e2e/kit-next-shelf-row.spec.ts`

## Manual test scenarios

1. `/uikit/next/#/full/personal-site?scenario=8%20books` at 1440 × 900: eight books in a row, Ruby in hand, its label and `Open` under it; a click on a spine brings it to hand.
2. `#/feature/personal-site`: the card shows the shelf scaled in its frame; the scenario switch lists the eight scenarios.
3. `Keyboard`: the ring on Dublin's spine; → moves the book in hand.
4. `Photo credits`: the sheet over the shelf; Escape closes it.

Walk (kit-only: agent manual-qa cannot drive the kit; Playwright walk at 1440 × 900 plus `uikit:qa:quick` 63/63):

- OK 1: eight books, Ruby in hand, label and `Open`; moving across Ruby opens it ajar and thumbs through; a click on October's spine brings it to hand.
- problem → fixed: `Open` was ink on ink (the prefixed `button { color: inherit }` outweighed `.ps-btn-ink`); demo's element rules now under `:where()`, e2e checks its colour and paint.
- OK 2: `#/feature/personal-site` card draws the shelf scaled in its frame; a click on a spine in the card works (pointer scaled to the root).
- OK 3, 4: covered by `e2e/kit-next-shelf-row.spec.ts` SH15, SH21.
