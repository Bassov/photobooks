## Decisions

1. The lift is `ui/PhotoTile`'s own hover; `ui/**` is not edited. The Tray portals one `TileCross` into the hovered tile's `[role="gridcell"]`; none while Replace is on, the folder is read or a photo is carried.
2. The cross takes no Tab stop (the keyboard's way is Del); its press stops propagation and the carry press skips it, so it neither picks nor carries. Its tooltip is `ui/Tooltip` with `keys="Del"`, replacing the file-name tip on the cross.
3. Del removes the picked tiles when the focused one is among them, else the focused one (rd-frame 4.2). The Tray reports `onRemove(ids)`; the demo decides.
4. `leaving` ids close up in 240 ms (`--t-move`); the demo drops them on a `setTimeout`, so `page.clock` drives it.
5. `RemovePhotosDialog` is `ui/Dialog` `tone="loss"`; its words come from `removeWords()`, exported for B14.
6. `TrayRemoveDemo` is the whole book in Arrange of its own (`BookDemo` is B3's); `useTrayRemove` owns the photos and the book's frames.

## Touch-set & Test Plan

| Path                                                            | Why                                    |
| --------------------------------------------------------------- | -------------------------------------- |
| `uikit/next/src/book/TileCross/TileCross.tsx`                   | the cross                              |
| `uikit/next/src/book/TileCross/TileCross.css`                   | its look                               |
| `uikit/next/src/book/RemovePhotosDialog/RemovePhotosDialog.tsx` | the dialog, `removeWords()`            |
| `uikit/next/src/book/demo/useTrayRemove.ts`                     | removing in the demo                   |
| `uikit/next/src/book/demo/TrayRemoveDemo.tsx`                   | the scenarios' frame                   |
| `uikit/next/src/book/scenarios/tray-photos/01-tray-remove.ts`   | TP01–TP04                              |
| `uikit/next/src/frame/Tray/Tray.tsx`                            | `onRemove`, `leaving`, the portal, Del |
| `uikit/next/src/frame/Tray/Tray.css`                            | the close-up                           |
| `e2e/kit-next-book-tray-remove.spec.ts`                         | the checks                             |

Reuse: `ui/Dialog`, `ui/Tooltip`, `ui/ToastRegion`, `ui/Icon` `x`, `Flatplan`, `EditorFrame`, `TopBar`; tokens `--on-ink`, `--ink`, `--t-move`. Tests: e2e at 1440 × 900 for each §6 B15 line, plus no cross on a tile the pointer left and none after it moves to another tile.
