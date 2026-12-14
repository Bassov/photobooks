## Decisions

1. `planCells(problemRevision)` reads the editor's book store (`getBookStoreSnapshot().book`); counts use the
   store's getters by spread id: `empty` = `getSpreadEmptyFrameCount(id)`; `missing` = resolved frames of
   `getSpreadPaintSnapshot(id)` where `frameShowsMissing(assetId, missingAssetChecker(problemRevision))` (the
   painter's hatch predicate). P11b passes `getProblemRevisionSnapshot()` and subscribes itself.
2. Cells: tagged union `cover | endpaper | spread`, stable `key` (`cover`, `endpaper-front`, `endpaper-back`,
   spread id); labels `Cover`, `Endpaper` (kit words), `pageLabel(i, spreadCount)`. Both endpapers follow
   `settings.endpapers.enabled`.
3. `planWindow({ count, columns, rowPx, gapPx, scrollTop, viewportPx })`: row `r` spans
   `[r·(rowPx+gap), r·(rowPx+gap)+rowPx)`; visible rows intersect `[scrollTop, scrollTop+viewport)`; drawn =
   visible ± 1, clamped. Returns `{ rows, firstRow, endRow, start, end }`; other cells are same-size boxes. Own
   function: `pasteboardWindow` counts by stride and over-draws when an edge falls in a gap.
4. Imports only `.ts` modules (`polka-no-old-screens`). N/A: security, UI, workers (pure functions).

## Touch-set & Test Plan

| File                                    | Why                                      |
| --------------------------------------- | ---------------------------------------- |
| `src/polka/plan/planModel.ts`           | cells                                    |
| `src/polka/plan/planModel.test.ts`      | endpapers on/off, empty, missing, labels |
| `src/polka/plan/planWindow.ts`          | drawn window                             |
| `src/polka/plan/planWindow.test.ts`     | top / middle / bottom of 100 spreads     |
| `src/polka/plan/planWindow.pbt.test.ts` | covers visible rows, ≤ visible + 2       |
| `docs/roadmap/P5/polka-plan-model.md`   | item                                     |

- Reuse: `pageLabel`, `getSpreadEmptyFrameCount`, `getSpreadPaintSnapshot`, `missingAssetChecker`, `frameShowsMissing`.
- e2e: none (no UI).
