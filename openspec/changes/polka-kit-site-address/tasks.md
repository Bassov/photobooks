## Implementation

- [x] 1. `page.ts`: `pageMarkup(owner, { makeHref, hold })` and `NO_SCRIPT`; `shelf.ts` writes it (`ShelfOwner` moves
      there, re-exported). Inline snapshots of `mountShelf`'s no-script and empty-shelf host markup recorded on the old
      code (`shelf.test.ts`), `page.test.ts`.
- [x] 2. `shelf.ts`: `credits: false` hides `Photo credits` and keeps `start.credits` from opening the sheet;
      `makeHref: null` draws no `Make your own`.
- [x] 3. `reader.ts`: `fullRoot` (to `createFullscreen`) and `onView`; `reading.ts`: `onAt`, `close()`, `root`
      (`reading.test.ts`, `reader.test.ts`).
- [x] 4. Door line `page` in `src/shelf/kit.ts` (+ `kit.test.ts`), `SHELF_MODULES` line in
      `scripts/check-polka-tree.mjs`. Evidence: fc1d056a; `uikit/src/shelf/site` + `src/shelf` unit 85 passed; item
      kit e2e 104 passed (SH07 timed out once at load 25, then 3/3 at load 11).

## Manual test scenarios

N/A: `[prep]`, no pixel or interaction change; the kit e2e of the roadmap item are the browser check.
