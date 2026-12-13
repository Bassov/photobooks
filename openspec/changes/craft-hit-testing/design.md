## Decisions

1. `editorHit(target)` returns a tagged union in the order starters decide: `crop` (crop mode open; `frame` set when the press is on the cropped frame), `pan` (`isSpaceHeld()`), `handle`, `frame`, `paper`, `pasteboard`, `chrome`. `crop` precedes `pan` because `cropGesture` never checked Space; `frameGesture` returns on both, so its order is unchanged.
2. `frameAt(target)` gives the frame node with store facts: ids from the target and its spread view (delegation), `filled` = frame has `assetId` and is not text, `text` = `isTextFrame(frame)`, via `editableSpread` + `findSpreadFrame` (same lookup as `spreadContext`). These mirror `SpreadView` `kindAttrs`. `galleryDrop` Delete uses `frameAt` directly, so crop mode does not hide the focused frame.
3. The crop frame is matched by ids (own frame, crop target spread/frame), the same rule `ConnectedSpreadView` uses to set `data-crop-active`.
4. Elements stay in the hit (`element`, `spread`): gestures still measure them at the press (allowed by `docs/future-architecture.md`).

## Touch-set & Test Plan

| Path                                   |
| -------------------------------------- |
| `src/editor/editorHit.ts`              |
| `src/editor/editorHit.test.ts`         |
| `src/editor/frameGesture.ts`           |
| `src/editor/frameGesture.test.ts`      |
| `src/editor/galleryDrop.ts`            |
| `src/editor/galleryDrop.keys.test.ts`  |
| `src/editor/cropGesture.ts`            |
| `src/editor/cropGesture.test.ts`       |
| `docs/roadmap/P5/craft-hit-testing.md` |

- Reuse: `isSpaceHeld`, `getCropTarget`, `editableSpread`, `findSpreadFrame`, `isTextFrame`, `SPREAD_SELECTOR`.
- Unit: `editorHit.test.ts` per kind plus stale-attribute case; frameGesture filled cases put the photo in the store instead of the attribute; Delete on a filled / empty frame; crop fixture is a spread view + frame button.
- e2e: existing specs (free-frames, frame-resize-esc, direct-crop, drag-swap, drag-place, design-r2-toolbar-kitset pan) via `test:e2e:changed`.
