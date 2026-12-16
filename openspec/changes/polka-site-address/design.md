## Decisions

1. `reader/address.ts` `createAddress` holds the rules; window, history and shelf readiness are injected (unit tests
   with fakes). The slot passes `onAt`, `root: <html>` and `attach`.
2. Catalog page: URLs are absolute from the home (its URL at mount), so a push never stacks on a book's path. A book
   entry current → replace (turn, popstate's own open, end card's next book); else push. Close on a book entry →
   `history.back()`, as today's `SiteApp`. Writes are muted while a popstate is handled.
3. Book page: the one book opens at `slideForHash` once the shelf is ready; turns replace the hash; close goes home
   (`pageHref(catalogHref)`).
4. Opening by address goes through P48a's opener (data, decode, failure toast): `slots/reader.ts` registers it via
   `opened(reading, onOpen)` (a `WeakMap`), and reads the home's base once so a later `book.json` resolves from the
   home, not `books/<key>/` (3 lines).
5. Security: page data reaches `history` / `location.assign` only through `pageHref`; a popstate `siteBook` opens
   only when it equals a shelf book's href.
6. UI is kit-only (Copy link, toast, full screen, RD10, Esc order); no new tokens; no `navigator.share`; `ui-review`.

## Touch-set & Test Plan

- Files: `src/shelf/reader/address.ts` (rules) + `address.test.ts`; `src/shelf/slots/address.ts` (wiring);
  `src/shelf/slots/reader.ts` (Decision 4); `src/shelf/slots/slots.test.ts`; `e2e/polka-site-reader.spec.ts`;
  `openspec/specs/site-viewer/spec.md` (delta).
- Reuse: `pageHref`, `hashForSlide`, `slideForHash`, kit `Reading` / `Shelf`.
- Unit: push / replace / back, popstate, mute, book page, sample silence, ready wait.
- e2e: empty (no full screen), happy (A1), interact (A2–A5), A6, A7.
