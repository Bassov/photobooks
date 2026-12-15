## Implementation

- [ ] 1. `src/shelf/model/sampleShelf.ts` + unit test.
- [ ] 2. `src/shelf/slots/{reader,address,head}.ts` stand-ins and `src/shelf/mountSite.ts` + unit test.
- [ ] 3. `src/shelf/main.ts`, `src/shelf/site.css`, `shelf.html`, the `shelf` entry in `vite.config.ts`.
- [ ] 4. `e2e/polka-site-shelf.spec.ts`: M1–M4, empty, sample, keyboard.

## Manual test scenarios

1. `/shelf.html?books=8` at 1440 × 900: header, eight books, label, count, footer; → brings the next book to hand.
2. `/shelf.html`: the product's sample site's books on the shelf.
3. `/shelf.html?books=0`: `No books on this shelf yet.`
