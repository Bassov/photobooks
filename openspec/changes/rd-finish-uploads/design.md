## Decisions

1. Publish's and the website's states (`RowCard<Why>`: rest, run, done, fail; plus `hosting`, `online`, `folder`) live in `FinishStart` (`state.ts`); pure moves in `demo/uploads.ts` (step, start, choose folder, turns, `afterShown`).
2. The sheet unmounts its cards when it closes and `FinishDemo.tsx` is N7's, so `UploadsHost` (wrapped round each scenario in `scenarios.ts`) holds those states and their clocks (Publish 10 s, website 8 s, `useRunClock`). `FinishCards` reports that it is shown; when no cards stand after a commit (strict mode mounts twice), a done or failed card goes back to rest: Publish becomes online, the website keeps its folder (not after another program's folder).
3. Turns: while one upload runs, the other's starting button is the disabled command (`aria-disabled`, kept in the Tab order) inside `TooltipTrigger` with the hand-off's sentence; the busy button (also `aria-disabled` from React Aria) keeps its own look.
4. `CopyLine`: `Link` holds both words in one grid cell (the hidden one `visibility: hidden`, `aria-hidden`), so its box is the longer word's and the shown word stands at the right edge; `Copied` for 2000 ms, restarted by each press; the text cut with an ellipsis, `title` = the whole text.
5. Undrawn numbers follow the drawn rules: SE06's one-line reason gives a 102.13 card; IP03's line wraps (91).

## Touch-set & Test Plan

| Path                                                | Why                           |
| --------------------------------------------------- | ----------------------------- |
| `uikit/next/src/finish/CopyLine/CopyLine.tsx`       | new                           |
| `uikit/next/src/finish/CopyLine/CopyLine.css`       | new                           |
| `uikit/next/src/finish/OutcomeCard/OutcomeCard.tsx` | `inState`                     |
| `uikit/next/src/finish/OutcomeCard/OutcomeCard.css` | top-align, lines, off command |
| `uikit/next/src/finish/demo/FinishCards.tsx`        | the two row cards             |
| `uikit/next/src/finish/demo/UploadsHost.tsx`        | new                           |
| `uikit/next/src/finish/demo/uploads.ts`             | new                           |
| `uikit/next/src/finish/demo/state.ts`               | row-card types                |
| `uikit/next/src/finish/demo/run.ts`                 | clocks, steps                 |
| `uikit/next/src/finish/demo/words.ts`               | words                         |
| `uikit/next/src/finish/demo/check.ts`               | `settings:hosting`            |
| `uikit/next/src/finish/scenarios.ts`                | `UploadsHost`                 |
| `e2e/kit-next-finish-uploads.spec.ts`               | new                           |

Plus 14 scenario files under `uikit/next/src/finish/scenarios/`. Reuse: `RunBlock`, `FailBlock`, `ResultList`, `Button`, `Link`, `Tooltip`. Tests: e2e only (the kit has no unit tests); paint check of the published card's CopyLine.
