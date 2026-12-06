## Decisions

1. Row-card states (`RowCard<Why>`, `hosting`, `online`, `folder`) in `FinishStart`; pure moves in `demo/uploads.ts`. The sheet unmounts its cards and `FinishDemo.tsx` is N7's, so `UploadsHost` (round each scenario, `scenarios.ts`) holds them, runs their clocks, and puts a shown result back to rest when no cards stand after a commit.
2. Until N7, a Finish-button press that opens nothing remounts the demo with the sheet open.
3. The waiting button: `aria-disabled` inside `TooltipTrigger`; the busy one keeps its own look.
4. `CopyLine`: both words in one grid cell, so the box is the longer word's.
5. Tokens: `--r-ctl`, `--edge`, `--off`, `--ink-2`, `--ink-3`. e2e: rest, run, done, fail, interact; `ui-review` before push.

## Touch-set & Test Plan

| Path                                                                         |
| ---------------------------------------------------------------------------- |
| `uikit/next/src/finish/CopyLine/CopyLine.tsx`                                |
| `uikit/next/src/finish/CopyLine/CopyLine.css`                                |
| `uikit/next/src/finish/OutcomeCard/OutcomeCard.tsx`                          |
| `uikit/next/src/finish/OutcomeCard/OutcomeCard.css`                          |
| `uikit/next/src/finish/demo/FinishCards.tsx`                                 |
| `uikit/next/src/finish/demo/UploadsHost.tsx`                                 |
| `uikit/next/src/finish/demo/uploads.ts`                                      |
| `uikit/next/src/finish/demo/state.ts`                                        |
| `uikit/next/src/finish/demo/run.ts`                                          |
| `uikit/next/src/finish/demo/words.ts`                                        |
| `uikit/next/src/finish/demo/check.ts`                                        |
| `uikit/next/src/finish/scenarios.ts`                                         |
| `uikit/next/src/finish/scenarios/finish-sheet/06-two-runs.tsx`               |
| `uikit/next/src/finish/scenarios/in-app-publish/01-no-hosting.tsx`           |
| `uikit/next/src/finish/scenarios/in-app-publish/03-already-online.tsx`       |
| `uikit/next/src/finish/scenarios/in-app-publish/04-publishing.tsx`           |
| `uikit/next/src/finish/scenarios/in-app-publish/05-published.tsx`            |
| `uikit/next/src/finish/scenarios/in-app-publish/06-failed-no-answer.tsx`     |
| `uikit/next/src/finish/scenarios/in-app-publish/07-failed-key.tsx`           |
| `uikit/next/src/finish/scenarios/in-app-publish/08-waiting.tsx`              |
| `uikit/next/src/finish/scenarios/static-export/02-folder-chosen.tsx`         |
| `uikit/next/src/finish/scenarios/static-export/03-saving.tsx`                |
| `uikit/next/src/finish/scenarios/static-export/04-saved.tsx`                 |
| `uikit/next/src/finish/scenarios/static-export/05-failed-another-folder.tsx` |
| `uikit/next/src/finish/scenarios/static-export/06-failed-no-access.tsx`      |
| `uikit/next/src/finish/scenarios/static-export/07-waiting.tsx`               |
| `e2e/kit-next-finish-uploads.spec.ts`                                        |

Tests: e2e only (the kit has no unit tests), with one paint check.
