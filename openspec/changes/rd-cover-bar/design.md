## Decisions

1. `CoverBar` is a plain `div role="toolbar"` with `ui/Toolbar`'s `Pager`, `ToolbarRule` and `.pk-bar` look, not `SpreadBar` (no slot) nor React Aria's `Toolbar` (one Tab stop per group, spec 4.8).
2. `Design` and `Colour`: labelled groups of `ToggleButton`s, ← → move a roving tab stop.
3. `FontList` is a popover anchored to the bar; its left edge follows the roadmap's rule from the spine note's element.
4. The cover state lives in `CoverDemo`; `coverContext.ts` carries it to `Flatplan`'s cells.

## Touch-set & Test Plan

| Path                                                          | Why                   |
| ------------------------------------------------------------- | --------------------- |
| `uikit/next/src/cover/CoverBar/CoverBar.tsx`                  | bar                   |
| `uikit/next/src/cover/CoverBar/CoverBar.css`                  | bar look              |
| `uikit/next/src/cover/FontButton/FontButton.tsx`              | button                |
| `uikit/next/src/cover/FontButton/FontButton.css`              | button look           |
| `uikit/next/src/cover/FontList/FontList.tsx`                  | list                  |
| `uikit/next/src/cover/FontList/FontList.css`                  | list look             |
| `uikit/next/src/cover/demo/cover.ts`                          | `FONTS`, `Cover.font` |
| `uikit/next/src/cover/demo/coverContext.ts`                   | cover for cells       |
| `uikit/next/src/cover/demo/CoverDemo.tsx`                     | state, bar            |
| `uikit/next/src/cover/CoverFace/CoverFace.tsx`                | title face            |
| `uikit/next/src/cover/CoverSet/CoverSet.tsx`                  | note element          |
| `uikit/next/src/cover/TableNote/TableNote.tsx`                | `ref`                 |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`                   | reads context         |
| `uikit/next/src/cover/scenarios/cover-editor/02-cover-bar.ts` | CV02                  |
| `e2e/kit-next-cover-bar.spec.ts`                              | C3 checks             |
| `docs/roadmap/P5/rd-cover-bar.md`                             | item                  |

Reuse: `Pager`, `SearchField`, `ListBox`, `Tooltip`; tokens per `docs/design.md` / kit `tokens.css`. Tests: the e2e of the roadmap's Done when; skill `ui-review` before push.
