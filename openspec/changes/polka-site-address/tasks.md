## Implementation

- [ ] 1. `src/shelf/reader/address.ts`: catalog push/replace/back, popstate, book page open/hash/home, `opened`
      registry, ready wait (+ `address.test.ts`).
- [ ] 2. `src/shelf/slots/address.ts` replaces the stand-in (`onAt`, `root: <html>`, `attach`); `slots/reader.ts`
      registers its opener and reads the home's base once (+ `slots.test.ts`).
- [ ] 3. `e2e/polka-site-reader.spec.ts`: a book page route; address rows, A1–A7.

## Manual test scenarios

1. Published shelf: open a book, → twice, reload → same book, same view; Back closes, Forward opens.
2. Copy link → `Link copied`; full screen covers the page; Esc ends full screen, then zoom, then the book.
