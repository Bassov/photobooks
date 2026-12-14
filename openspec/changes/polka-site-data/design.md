## Decisions

1. The kit's `Book` / `Photo` / `Cover` / `ShelfOwner` are written out by shape in `kitShape.ts`: the model may not
   import `uikit/` (depcruise `kit-through-the-door`, T1), and the door holds no `shelf.ts` / `engine.ts` line yet.
   The test mounts the values through the kit's real `mountShelf`, read by `import.meta.glob` (the
   `src/polka/start/prints.test.ts` precedent), so a shape drift fails D1.
2. Sizes: the export names files by hash, so each `srcset` candidate is placed by its long edge (`site-thumb` ≤ 480,
   `site-display` ≤ 1600, else `site-large`); 160 and 640 read the thumb, 1600 the display, 3840 the large; an
   absent preset leaves its keys out.
3. Cover: `design` = the entry's, else `designOf` of a cover with the entry's photo presence, as the kit's
   letter. `ink` = `stampOn(cloth)`, `onPhoto` and
   `onSpine` by `lightOn`, `wash` = cloth, `scrim` false (no texture known). The cover picture's id is
   `<slug>-cover`. Slug = the 16 hex of `books/<key>/`, else the entry's id (the sample's links).
4. `makeHref`: the given app origin when `https:` and not `localhost`, else absent.

## Touch-set & Test Plan

| File                                | Why                                                          |
| ----------------------------------- | ------------------------------------------------------------ |
| `src/shelf/model/kitShape.ts`       | the kit's data by shape                                      |
| `src/shelf/model/bookOf.ts`         | entry → `Book`, format, views, opened spreads, `shelfDataOf` |
| `src/shelf/model/coverOf.ts`        | the cover via `coverDesign.ts` + `coverTone.ts`              |
| `src/shelf/model/photos.ts`         | `ImageRef` → `Photo`                                         |
| `src/shelf/model/owner.ts`          | owner, `makeHref`                                            |
| `src/shelf/model/shelfData.test.ts` | D1–D5 and the table                                          |

- Reuse: `designOf`, `stampOn`, `lightOn`, `homeHead`, `homeLead`, `sampleSiteInput`.
- Tests: unit only (no UI); no e2e until P46c.
