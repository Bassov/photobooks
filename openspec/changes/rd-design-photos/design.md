## Decisions

1. `DesignDemo` holds the spread on the table and the tray's state (shown, per scenario in `sessionStorage`); going
   to another spread remounts the spread's demo. `spreads.ts` `bookSpread(i)`: Design's drawing, else the sample
   book's planned spread.
2. Hidden: `TrayLine`; shown: rd-frame's `Tray` with `onHide` (its last button). The footer's run lives in
   `Tray.css`; `EditorFrame` is untouched. No new tokens (`--t-move`, `--tint`); skill `ui-review` applies.
3. Placed: the sample flags plus the spread's frames; a photo's place is its first spread in page order. `Tray`
   gains `tipOf(id)` and `onGo(id)`; Arrange passes neither.
4. Picking reuses `Tray.onChoose` and rd-book's sentence; `FramePanel` shows the empty frame, `PhotoSection` gains
   `onPlace`; the menu's `place` / `replace` start it. A pick is one step of Undo.

## Touch-set & Test Plan

| Path                                                            |
| --------------------------------------------------------------- |
| `uikit/next/src/design/demo/DesignDemo.tsx`                     |
| `uikit/next/src/design/demo/FramePanel.tsx`                     |
| `uikit/next/src/design/demo/state.ts`                           |
| `uikit/next/src/design/demo/spreads.ts`                         |
| `uikit/next/src/design/demo/useSelection.ts`                    |
| `uikit/next/src/design/demo/usePhotos.tsx`                      |
| `uikit/next/src/design/demo/photos.ts`                          |
| `uikit/next/src/design/Inspector/PhotoSection.tsx`              |
| `uikit/next/src/frame/Tray/Tray.tsx`                            |
| `uikit/next/src/frame/Tray/Tray.css`                            |
| `uikit/next/src/design/scenarios/photos-in-design/01-photos.ts` |
| `uikit/next/src/pages/rd-design.ts`                             |
| `e2e/kit-next-design-photos.spec.ts`                            |

- Tests: e2e `kit-next-design-photos` (PD01–PD05, the D18 line, paint once); existing tray / book / design specs green.
