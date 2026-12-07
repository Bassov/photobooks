## Implementation

- [x] 1. `engine.ts`: `Slot` `angle?`, `look?`; `Spread` `texts?`, `items?`; `renderSpread` draws items, slots and texts by layer, caption, folios only without items, fold; no slot for `photoId: null`; unit test (`engine.test.ts`)
- [x] 2. `engine.css`: styled slot, 40 % line, text and item rules, the two tiny steps under `.pk-site` (`kit-next-paper-site` strip checks)
- [x] 3. `shelf/demo/designed.ts` `siteSpreadOf`, `designedHero`; `sets.hero()` uses it; unit test (`designed.test.ts`)
- [x] 4. Scenarios PV06, RD16 and their rows in `pages/rd-shelf.ts`
- [x] 5. `e2e/kit-next-paper-site.spec.ts` (2 passed; `kit-next-shelf-*` 78 passed unchanged)

## Manual test scenarios

1. `#/full/site-preview-mode?scenario=A spread made in Design`: pages 7–8 show Hairline, the own style turned 4°, Soft corners, the Title, Body, two heads and `7`, no empty frame; pages 3–4 keep the engine's folio.
2. `#/full/site-lightbox?scenario=A spread made in Design`: the same in the reader; the strip's 7–8 and `All pages`' 7–8 show the texts.
