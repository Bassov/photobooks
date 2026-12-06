## Decisions

1. The run lives in `demo/hosting.ts`: step 3, `row`, `site`, `fresh`, `RUN_MS` 1200 on a closure timer; after row 6 `connected` with a fresh kept key (low-entropy fakes). A scenario opened mid-run stands `MOMENT_MS`, then runs on.
2. Fail once: stop `taken` (row 3), read from the demo-only `window.pkSetupAnswer`; `Try again` goes on from that row.
3. New `settings/SetupRun`: rd-finish's `CheckList` (import-only) has no in-hand / to-come rows and reorders; follow-up in the PR body. The failed row's reason sits inside its `<li>` so each row box stays 29.
4. `KeptKey` takes `fresh` (facts and notes); `KeyState` unchanged.
5. `swap()` opens the other way at its start; numbers from the roadmap item and Designer spec.

Primitives and tokens: `SetupSteps`, `FormFoot`, `KeyState`, `ReadRows`, `Icon`, `Spinner`, `Link`, `Button`; `--ink`, `--ink-2`, `--ink-3`, `--hair`. `ui-review` and `uikit:qa:quick` apply. Security: none in scope.

## Touch-set & Test Plan

| Path                                                                                | Why            |
| ----------------------------------------------------------------------------------- | -------------- |
| `uikit/next/src/settings/demo/hosting.ts`                                           | machine, words |
| `uikit/next/src/settings/demo/SetupWay.tsx`                                         | step 3, link   |
| `uikit/next/src/settings/demo/HostingSection.tsx`                                   | swap, status   |
| `uikit/next/src/settings/KeptKey/KeptKey.tsx`                                       | fresh page     |
| `uikit/next/src/settings/KeptKey/KeptKey.css`                                       | the note       |
| `uikit/next/src/settings/SetupRun/SetupRun.tsx`                                     | run rows       |
| `uikit/next/src/settings/SetupRun/SetupRun.css`                                     | run rows       |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/09-setting-up.tsx`        | HS09           |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/10-setup-failed.tsx`      | HS10           |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/11-set-up.tsx`            | HS11           |
| `uikit/next/src/settings/scenarios/settings-hosting-setup/12-set-up-token-left.tsx` | HS12           |
| `e2e/kit-next-settings-setup-run.spec.ts`                                           | T9 checks      |

- e2e: happy (run to the fresh page); moment (HS09); failure (HS10, Try again, Cancel); notes (HS11, HS12); links swap; paint once.
