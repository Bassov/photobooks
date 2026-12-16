## Decisions

1. No door lines: `PublishCardView` / `SiteCardView` fail the product's `exactOptionalPropertyTypes` (`off`,
   `isDisabled: … | undefined`), and `uikit/**` is read-only here. As P40's `PdfCard`, each card is drawn from the
   door's closed parts the way its view draws them; `kitFinish.ts` and `check-polka-tree.mjs` stay unchanged. Kit
   gap, PR body.
2. Pure models (`publishModel.ts`, `siteModel.ts`) turn `finishRuns`, the hosting summary, the published record
   (`bookPublishStatus`) and the folder's name into the kit's words; a run failed `unconnected` is IP01.
3. Copy link: the kit's `CopyLine` copies the text it shows. The address is shown without its scheme, and a capture
   listener on the card writes the whole `bookUrl` right after the kit's copy (no wrapper: the kit's
   `.pk-cline + .pk-run-note` spacing holds). Kit gap, PR body.
4. `Connect hosting` / `Open Hosting settings`: `closeThen` closes the sheet, then `settingsStore.open('Hosting',
'book')` (called only).
5. The folder is keyed by library id (`SESSION_FOLDER_KEY` without one). `Save website` calls
   `startExportSite(folder)` inside the press; its first synchronous step is `requestFolderWrite`, so a refusal
   ends in `permission` (SE06) and write is asked once.
6. Security: write access only inside the press; handles stay in IndexedDB as today; the summary has no secret.
7. Look: the kit's closed parts only (`OutcomeCard`, `RunBlock`, `ResultList`, `CopyLine`, `FailBlock`, `Button`,
   `Link`, `Tooltip`); no new tokens, no CSS. `useFinish` hands the cards the hosting summary and the book id (its
   `publishLine` moves into `publishModel`).

## Touch-set & Test Plan

- Files:

| Path                                        |
| ------------------------------------------- |
| `src/polka/finish/publishModel.ts`          |
| `src/polka/finish/publishModel.test.ts`     |
| `src/polka/finish/PublishCard.tsx`          |
| `src/polka/finish/PublishCard.test.tsx`     |
| `src/polka/finish/siteModel.ts`             |
| `src/polka/finish/siteModel.test.ts`        |
| `src/polka/finish/useSiteFolder.ts`         |
| `src/polka/finish/useSiteFolder.test.ts`    |
| `src/polka/finish/SiteCard.tsx`             |
| `src/polka/finish/SiteCard.test.tsx`        |
| `src/polka/finish/cardParts.tsx`            |
| `src/polka/finish/useFocusOnState.ts`       |
| `src/polka/finish/useFocusOnState.test.tsx` |
| `src/polka/finish/useFinish.ts`             |
| `src/polka/finish/useFinish.test.ts`        |
| `src/polka/finish/FinishHost.tsx`           |
| `src/polka/finish/FinishHost.test.tsx`      |
| `e2e/polka-finish-site.spec.ts`             |
| `e2e/polka-finish-sheet.spec.ts`            |
| `docs/roadmap/P5/polka-finish-site.md`      |

- Tests: unit for both models (each state and reason), the hook, both cards; e2e N1–N12 (runs' seam, fake R2 route,
  OPFS folder as the picker). Skill `ui-review` on Finish: empty / happy / interact.
