## Decisions

1. `book/demo/making.ts` is a pure module: phases `read → sort → book` (B18 inserts `fly` before `book` through `nextPhase`); grid and box maths ported from Studio `making.js`; `isHeld()` reads `hold=1` as `isStill` reads `still`.
2. Motion is the Web Animations API per tile, as in the Studio. The sorting still pauses each sort animation half-way in distance, so playing on continues the same animation. A scenario opens on its still, holds 1.2 s, then plays on; `?hold=1` never plays on. `Skip`, a key or a click jumps to `book`. The e2e checks the still's first frame.
3. `TopBar` takes `making?: { on, onSkip }`: the bar's making state is then the caller's, `Skip` stands first on the right; when it ends the bar wakes with rd-frame's toast. A04 (no prop) is unchanged.
4. Tokens and primitives: the kit's `--ease-spring`, `--shadow-contact`, `--r-paper`, `--table`; `EditorFrame`, `Tray` (R6 reading row), `Table` (status line), `Flatplan`, `Button`. No new tokens.

## Touch-set & Test Plan

| File                                                      | Part          |
| --------------------------------------------------------- | ------------- |
| `uikit/next/src/book/demo/making.ts`                      | timeline      |
| `uikit/next/src/book/Making/Making.tsx`                   | contact sheet |
| `uikit/next/src/book/Making/Making.css`                   | its look      |
| `uikit/next/src/book/Making/MakingDemo.tsx`               | the frame     |
| `uikit/next/src/book/scenarios/book-making/01-reading.ts` | BM01          |
| `uikit/next/src/book/scenarios/book-making/02-sorting.ts` | BM02          |
| `uikit/next/src/frame/TopBar/TopBar.tsx`                  | `Skip`        |
| `uikit/next/src/frame/TopBar/barDemo.ts`                  | making state  |
| `e2e/kit-next-book-making.spec.ts`                        | checks        |
| `docs/roadmap/P5/rd-book-making.md`                       | item          |

- Tests: e2e only (kit has no unit lane); `kit-next-frame-topbar` A04 stays green.
