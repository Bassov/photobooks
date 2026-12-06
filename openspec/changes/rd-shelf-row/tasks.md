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
