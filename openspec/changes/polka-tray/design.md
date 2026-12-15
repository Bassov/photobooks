## Decisions

1. `placed` = in an image frame of `book.spreads` (cover, endpapers not counted); `placements.ts` unedited.
2. The kit owns sort/filter; `Fill empty frames` reads the sort chip and orders with `deriveGalleryView`.
3. Tick (`onGo`) cycles the photo's spread frames: `open(spread)`, `pickFrame(frame)`.
4. Run from `importProgressStore`; import errors → `leftOut` (`format` / `heic` / `unread`).
5. Height `photobooks.polka.tray.v1` = `{ tile }` clamped 56–104; the kit keeps it inside, so the host restores it
   through `bounds` and `--pk-win-h`, saves it from `--pk-tile-h`.
6. Folder: kit `Dialog` with `trayFolder.ts` words, then today's `showDirectoryPicker` and `changePhotoFolder`;
   a closed or refused dialog changes nothing; no new permission. `Check for new photos` → toast `runToast`.
7. Carry: a press moved 4 px → `carry.start`, release → `end`; Replace on → `onChoose = choose`.
8. Thumbs: `ensureThumb` + `subscribeThumb` per gallery photo (the cache publishes only watched ids).

UI: kit primitives only (`Tray`, `Dialog`, toasts); skill `ui-review` before push.

## Touch-set & Test Plan

| `src/polka/editor/slots/Tray.tsx` |
| `src/polka/editor/tray/TrayHost.tsx` |
| `src/polka/editor/tray/trayPhotos.ts` |
| `src/polka/editor/tray/useTrayRun.ts` |
| `src/polka/editor/tray/trayPrefs.ts` |
| `src/polka/editor/tray/trayAsk.ts` |
| `src/polka/kitFrame.ts` |
| `src/polka/kitFrame.test.ts` |
| `scripts/check-polka-tree.mjs` |
| `uikit/src/frame/Tray/Tray.tsx` |
| `e2e/polka-tray.spec.ts` |

- Gate edit: `check-polka-tree.mjs` `FRAME_MODULES` +3 entries, required by T1 for the new door lines (T6 closure
  still applies to them).
- Tests: unit beside each `.ts` + `TrayHost.test.tsx`; e2e T1–T8, paint probes for T1, T3, T5.
