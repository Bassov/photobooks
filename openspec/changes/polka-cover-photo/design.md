## Decisions

1. `CoverPhotoView` is held back from `kitCover.ts` (T6), so `CoverPhotoHost` draws the kit's selection in its `pk-coverphoto*` classes and kit tokens (no new tokens; `docs/design.md`), with `kitFrame`'s `PhotoBar` (no Caption), through the door's `CoverPhotoSlot`.
2. Geometry is the engine's on the trim box: drag `panCrop`, zoom `clampCrop`, Rotate `turnedCrop`. `coverOf` maps `shownCropRect` to the kit crop `{zoom %, x, y, turn}`.
3. A drag or a zoom run is one step: its `setCoverCrop` ops share `gesture`. Selection is local, so undo keeps it.
4. `state/replace.ts` gets a cover target; `choose` dispatches `setCoverPhoto`.
5. `CoverScreen` mounts P13's `CarryLayer`; `useCoverDrop` (window capture, layout effect) lights the front and on release dispatches `setCoverPhoto`, then `end()`. A saved Type only front takes none.
6. Remove: `removeCoverPhoto`, toast with `undoBook`, focus the empty front's key.
7. Security: no new blob URLs, workers or `postMessage`; the picture is the existing cached cover URL.

## Touch-set & Test Plan

| File                                 |
| ------------------------------------ |
| `src/polka/cover/useCoverPhoto.ts`   |
| `src/polka/cover/CoverPhotoHost.tsx` |
| `src/polka/cover/coverPhoto.css`     |
| `src/polka/cover/useCoverDrop.ts`    |
| `src/polka/cover/coverModel.ts`      |
| `src/polka/cover/CoverScreen.tsx`    |
| `src/polka/editor/state/replace.ts`  |

- Tests: unit per file; `e2e/polka-cover-photo.spec.ts` Y1–Y4 (empty: bare front lit; happy: ring + bar painted; interact: drag, undo, Remove, Replace). `ui-review` before push.
