## Decisions

1. `FinishDemo` gets an optional `onFinish(open, host)`: the bar's Finish calls it in place of `open` (absent → today).
   `BookPart`'s `BookUnderFinish` passes `useGather()`'s callback.
2. `demo/Gather.tsx` is imperative (one run per press; the hook stops it on unmount). At press time it gates on the
   session (`at.view === "book"`), `innerWidth ≥ 760`, reduced motion, `isStill()` and papers in view; else `open()`.
3. Ghosts and Book3D live in one overlay over the Finish host; timers are `setTimeout` (a paused clock drives them).
   The Book3D is `sets.hero()` (BookSide's photo series, its 4:3 box) titled with the session's title.
4. `book3d.ts` gains pose `front` (`facing` + `ry: 0`). `data-gathering` on the host hides `BookSide`'s cover and crop
   marks until `settled()`.
5. Esc / a press during it: swallowed at window capture; everything torn down, the sheet open, its animations finished.
6. Tokens: only existing kit ones (`SOFT`, the paper's own classes on the ghosts); no new token. `ui-review` before push.

## Touch-set & Test Plan

| Path                                        | Why                                      |
| ------------------------------------------- | ---------------------------------------- |
| `uikit/next/src/demo/Gather.tsx`            | the gathering                            |
| `uikit/next/src/demo/Gather.css`            | overlay, ghosts, hidden papers and cover |
| `uikit/next/src/demo/parts/BookPart.tsx`    | mount `useGather`                        |
| `uikit/next/src/finish/demo/FinishDemo.tsx` | `onFinish` prop                          |
| `uikit/next/src/shelf/site/book3d.ts`       | `front` pose                             |
| `e2e/kit-next-demo-gather.spec.ts`          | Done when                                |

- e2e with a paused clock, per the roadmap's Done when.
