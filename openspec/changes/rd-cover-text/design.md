## Decisions

1. `CoverText`'s marks are real children, not `::after`, so checks measure them.
2. Typing goes through a visually hidden `<input>`; the place draws the draft and its own caret (the Studio's `.k-caret`), which a native caret cannot match.
3. The draft lives in `cover/demo/text.ts` (`useCoverText`): the faces and the spine draw it, so size and lines follow the typing.
4. Kept edits are steps of the frame's `History`, passed to the Cover screen's `TopBar` through `BarStartContext` (rd-book's `useArrange` pattern).
5. Ground: `lightText(cover, place)` by rd-cover-2 4.10.1 on `tone.ts`'s `lightOn`.
6. `CoverFace` gains an optional `text` slot; cells and bar designs pass none, so no placeholder leaves the Cover screen.

## Touch-set & Test Plan

| Path                                                           | Why                      |
| -------------------------------------------------------------- | ------------------------ |
| `uikit/next/src/cover/CoverText/CoverText.tsx`                 | new place                |
| `uikit/next/src/cover/CoverText/CoverText.css`                 | its marks                |
| `uikit/next/src/cover/demo/text.ts`                            | draft, history, ground   |
| `uikit/next/src/cover/CoverFace/CoverFace.tsx`                 | `text` slot              |
| `uikit/next/src/cover/CoverSet/CoverSet.tsx`                   | passes the slot          |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                      | start, hook, bar history |
| `uikit/next/src/cover/scenarios/cover-editor/13-cover-text.ts` | CV13–CV16, CV36          |
| `e2e/kit-next-cover-text.spec.ts`                              | the checks               |

- Reuse: `frame/demo/state.ts`, `BarStartContext`, `tone.ts`; tokens `--ink`, `--on-ink`, `--yellow`.
- e2e: empty, hover, typed (insets, colours, caret paint), keep / Esc / Undo, CV36. Skill `ui-review` before push.
