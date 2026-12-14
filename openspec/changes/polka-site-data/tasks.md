## Implementation

- [x] 1. `kitShape.ts`, `photos.ts`: the kit's data by shape; `ImageRef` → `Photo` (sizes by long edge, `dominant` = paper). Evidence: `shelfData.test.ts` D5, sizes.
- [x] 2. `coverOf.ts`: design via `designOf`, colours via `coverTone.ts`, title place. Evidence: D3, D4, colours.
- [x] 3. `owner.ts`, `bookOf.ts`: owner, `makeHref`, page / format, slug, views, opened spreads, `shelfDataOf` in catalog order. Evidence: D1, D2, order / owner / make-link tests.

## Manual test scenarios

N/A: no UI; nothing mounts the model until P46c.
