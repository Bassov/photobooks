## Implementation

- [x] 1. `src/shelf/reader/address.ts`: catalog push/replace/back, popstate, book page open/hash/home, `opened`
      registry, ready wait (+ `address.test.ts`). Commit 91cfcdb4.
- [x] 2. `src/shelf/slots/address.ts` replaces the stand-in (`onAt`, `root: <html>`, `attach`); `slots/reader.ts`
      registers its opener and reads the home's base once (+ `slots.test.ts`). Commit 91cfcdb4.
- [x] 3. `e2e/polka-site-reader.spec.ts`: a book page route; address rows, A1–A7 (`P48b the address`, 7 passed).
      Commit 91cfcdb4.

## Manual test scenarios

1. Published shelf: open a book, → twice, reload → same book, same view; Back closes, Forward opens.
2. Copy link → `Link copied`; full screen covers the page; Esc ends full screen, then zoom, then the book.

- problem (tool): `pnpm agent manual-qa` drives the editor shell only ("expected editor-shell visible"); a published
  shelf needs routed `#site-data` / `book.json`. Covered by e2e instead: `P48b the address` A1–A7, 7 passed.
- ui-review: pass — kit-only chrome, no new tokens; labelled commands, keyboard path, toast and RD10 bar within 0.5 px.
