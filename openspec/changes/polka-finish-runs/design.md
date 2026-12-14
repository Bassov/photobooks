## Decisions

1. `finishRuns` subscribes to the three `JobStore`s and steps only on a snapshot change: the old store's expiry to `idle` is ignored (the end is kept), and what stands at creation is `rest`. It never dispatches into the old stores, so the old tree works as today.
2. `sheetClosed()` sends every end to `rest`: each one has been in the open sheet, either because it came while open or because the sheet was opened with it.
3. `waits` reads the old stores' `running`, the same rule the old pills use.
4. Publish adds optional `phase` / `done` / `total` (absent on `start`), so the old pills and pins keep `percent`.
5. `pdfOptions` validates by hand: three fields, no zod in the editor chunk for this.
6. The test hook uses the session's literal guard; `finish/hosting.ts` holds the forced hosting summary. P39a mounts it.

## Touch-set & Test Plan

| File                                      | Why                                      |
| ----------------------------------------- | ---------------------------------------- |
| `src/editor/finish/finishRuns.ts`         | store                                    |
| `src/editor/finish/finishRuns.test.ts`    | U1–U6                                    |
| `src/editor/finish/pdfOptions.ts`         | options                                  |
| `src/editor/finish/pdfOptions.test.ts`    | U8                                       |
| `src/editor/finish/hosting.ts`            | forced hosting                           |
| `src/editor/finish/finishTestApi.ts`      | e2e hook                                 |
| `src/editor/finish/finishTestApi.test.ts` | hook                                     |
| `src/editor/publish/publishStore.ts`      | fields                                   |
| `src/editor/publish/publishStore.test.ts` | new cases                                |
| `src/editor/publish/startPublish.ts`      | fields                                   |
| `src/editor/publish/startPublish.test.ts` | fields (U7)                              |
| `knip.json`                               | one `!` entry until P39a mounts the core |

Tests: unit only; U1 on real job stores with fake timers.
