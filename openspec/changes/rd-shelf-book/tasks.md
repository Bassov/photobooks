## Implementation

- [x] 1. Port `core/engine.js` (1–747, 941–1173) to `shelf/site/engine.ts` + `engine.css` (8229094b)
- [x] 2. Port `core/book3d.js` / `.css` to `shelf/site/book3d.ts` + `book3d.css`, camera kept (8229094b)
- [x] 3. `.pk-site` root with the box rule: `site.css`, `root.ts` (8229094b)
- [x] 4. Photographs, `CREDITS.md`, typed manifest; `demo/books.ts` sets one / eight / `first(n)` / hero (8229094b)
- [x] 5. `pages/rd-shelf.ts` with §5 names, all `built: false`; glob scenarios; hidden `shelf-book` Facing / Spine / Ajar (8229094b)
- [x] 6. `e2e/kit-next-shelf-book.spec.ts`: box, poses, paint, prefix (4 passed locally)

## Manual test scenarios

1. `/uikit/next/#/full/shelf-book?scenario=Facing` at 1440 × 900: Ruby, red cloth round its photograph, turned 24°.
2. `?scenario=Spine`: the spine at the row's first place.
3. `?scenario=Ajar`: the book a little open, leaves showing.

Walk (kit-only: `pnpm agent manual-qa` cannot drive the kit; Playwright screenshots of the built preview, 1440 × 900):

- OK 1: Ruby, red cloth round the spaniel photograph, title and year, turned 24°, shadow below.
- OK 2: the spine with title and year, left of the middle.
- OK 3: the cover swung open, the title page (Ruby, Nora Vale, 2026) on the right leaf.
- Note: the root dev server does not serve `uikit/next/public` (existing `shots/*.webp` too), so photos show only in the build; out of scope.
