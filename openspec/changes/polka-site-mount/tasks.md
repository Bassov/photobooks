## Implementation

- [x] 1. `src/shelf/model/sampleShelf.ts` + unit test (`sampleShelf.test.ts`: the kit's `sets.first(n)` for 1–100).
- [x] 2. `src/shelf/slots/{reader,address,head}.ts` stand-ins and `src/shelf/mountSite.ts` + unit tests
      (`mountSite.test.ts`, `slots/slots.test.ts`).
- [x] 3. `src/shelf/main.ts` (+ `main.test.ts`), `src/shelf/site.css`, `shelf.html`, the `shelf` entry in `vite.config.ts`.
- [x] 4. `e2e/polka-site-shelf.spec.ts`: M1–M4, empty, sample, keyboard (6 passed locally).

## Manual test scenarios

1. `/shelf.html?books=8` at 1440 × 900: header, eight books, label, count, footer; → brings the next book to hand.
2. `/shelf.html`: the product's sample site's books on the shelf.
3. `/shelf.html?books=0`: `No books on this shelf yet.`
