## Decisions

1. The screen is the kit's `CoverSetView` + `CoverBarView` as children of the editor's `TableArea` (the kit's `Table`, `camera={false}`); `slots/Cover.tsx` re-exports `CoverScreen`.
2. `coverModel.ts`: design by R4 from the core's `designOf` (word → letter), cloth = `backFill`, ink = core `stampOn`; title/back/spine from the cover panels; crop centre = focus, zoom/turn → kit crop. `measureOf` reads `bookCoverGeometry` (page, spine mm, safe 5 / hinge 8, note), so a table shop or a manual width reads true. No separate `shopOf.ts`: the views take mm and words, and `settingsModel.shopOf` already maps a profile to the kit's `Shop`.
3. `faces.ts`: Lora, Lora Italic, Inter on `Lora Variable` / `Inter Variable` (D9); `In this book` = title face + text-frame faces (core `TEXT_STYLES`: title Lora, caption/body Inter); a pick → one `setCoverStyle { titleFont }`.
4. Bar: design and colour groups `off`, `canAdd={false}`, Next a no-op stand-in.
5. Cell: `CoverFaceHost` in PlanHost's `cover` slot, a click opens the Cover. The kit's `CoverOpenContext` (`book/FlatplanCell/coverOpen`) is on no door this item may edit (T6 refuses it on `kitCover`; `kitBook` is off limits), so Enter on the cell waits for that door line.
6. Picture: `useCachedCoverUrl` of the front asset, missing via `missingAssetChecker`; while loading an empty picture (the ground).

## Touch-set & Test Plan

- Files: `src/polka/cover/{CoverScreen,CoverFaceHost}.tsx`, `{coverModel,faces,useCoverPicture}.ts` + tests; `src/polka/editor/slots/Cover.tsx`; `src/polka/plan/PlanHost.tsx` (+ test); `src/polka/editor/EditorScreen.test.tsx` (Cover slot mocked); `src/polka/kitCover.ts` (+ test); `scripts/check-polka-tree.mjs` (`COVER_MODULES` only); `uikit/src/cover/{CoverBar/CoverBarView,FontList/FontList,TableNote/TableNote}.tsx`, `uikit/src/cover/settings.ts` (types only); `e2e/polka-cover.spec.ts`.
- Reuse: kit parts, core `designOf`/`stampOn`/`bookCoverGeometry`, `useCachedCoverUrl`.
- Tests: unit per `.ts` + screen; e2e V1–V7, V9 against `cover-editor` scenarios with paint probes (V1, V3, V9).
