## Decisions

1. `fly` is a phase of `demo/making.ts` between `sort` and `book`; its numbers and the flight plan are pure helpers there.
2. During `fly` the real `Flatplan` stands under `Making` on the same `Table`; `Making` measures it once laid out and moves its cells and frames with the Web Animations API from one start time (so a still pauses them all at 900 ms).
3. Flights are ghosts in a fixed layer portalled to `document.body` (the table clips): `pointer-events: none`, removed on finish, unmount and Skip.
4. `Tray` gains `placing` (count, unused tiles as places); 22 % / 70 % are the Studio's numbers (`editor.css` 402–405), no new token. Tokens: `--shadow-lifted`, `--ease-out`, `--ease-spring` (docs/design.md). Skill `ui-review` runs before push.
5. Reduced motion (system or BM04): no ghosts, no transforms, a 240 ms cross-fade.

## Touch-set & Test Plan

| Path                                                             | Why             |
| ---------------------------------------------------------------- | --------------- |
| `uikit/next/src/book/demo/making.ts`                             | phase, plan     |
| `uikit/next/src/book/Making/Making.tsx`                          | flight, reduced |
| `uikit/next/src/book/Making/Making.css`                          | ghost layer     |
| `uikit/next/src/book/Making/MakingDemo.tsx`                      | fly phase, tray |
| `uikit/next/src/frame/Tray/Tray.tsx`                             | `placing`       |
| `uikit/next/src/frame/Tray/Tray.css`                             | tile fades      |
| `uikit/next/src/book/scenarios/book-making/03-into-the-book.ts`  | BM03            |
| `uikit/next/src/book/scenarios/book-making/04-reduced-motion.ts` | BM04            |
| `e2e/kit-next-book-making-fly.spec.ts`                           | §6 B18 pins     |

e2e only: animation timing plus per-frame samples, boxes ≤ 0.5 px, reduced motion, one paint check.
