## Decisions

1. The screen is the kit's `CoverSetView` + `CoverBarView` in the editor's `TableArea`; `slots/Cover.tsx` re-exports `CoverScreen`. Kit parts only, no new tokens.
2. `coverModel.ts`: design by R4 (`designOf`, word → letter), cloth = `backFill`, ink = `stampOn`; panel texts; crop centre = focus, zoom/turn → kit crop. `measureOf` reads `bookCoverGeometry`, so a table shop reads true. No `shopOf.ts`: the views take mm and words.
3. `faces.ts`: Lora, Lora Italic, Inter (D9); `In this book` = title face + text-frame faces; a pick → one `setCoverStyle { titleFont }`.
4. Bar: design/colour groups `off`, `canAdd={false}`, Next a no-op stand-in.
5. Cell: `CoverFaceHost` in PlanHost's `cover` slot opens on click. Enter waits for a `CoverOpenContext` door line (`kitBook`, off limits).
6. Picture: `useCachedCoverUrl` of the front asset, missing via `missingAssetChecker`.
7. Door: `kitCover.ts` opens the face, set and bar; kit fixes are `| undefined` types and `cm` re-exported from `cover/shop`.

## Touch-set & Test Plan

| Path                                        |
| ------------------------------------------- |
| `src/polka/cover/CoverScreen.tsx`           |
| `src/polka/cover/CoverScreen.test.tsx`      |
| `src/polka/cover/CoverFaceHost.tsx`         |
| `src/polka/cover/CoverFaceHost.test.tsx`    |
| `src/polka/cover/coverModel.ts`             |
| `src/polka/cover/coverModel.test.ts`        |
| `src/polka/cover/faces.ts`                  |
| `src/polka/cover/faces.test.ts`             |
| `src/polka/cover/useCoverPicture.ts`        |
| `src/polka/cover/useCoverPicture.test.ts`   |
| `src/polka/editor/slots/Cover.tsx`          |
| `src/polka/editor/EditorScreen.test.tsx`    |
| `src/polka/plan/PlanHost.tsx`               |
| `src/polka/plan/PlanHost.test.tsx`          |
| `src/polka/kitCover.ts`                     |
| `src/polka/kitCover.test.ts`                |
| `scripts/check-polka-tree.mjs`              |
| `uikit/src/cover/CoverBar/CoverBarView.tsx` |
| `uikit/src/cover/FontList/FontList.tsx`     |
| `uikit/src/cover/TableNote/TableNote.tsx`   |
| `uikit/src/cover/settings.ts`               |
| `e2e/polka-cover.spec.ts`                   |

Tests: unit per `.ts` + screen; e2e V1–V7, V9 against `cover-editor` scenarios, paint probes V1, V3, V9.
