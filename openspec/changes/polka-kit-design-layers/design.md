## Decisions

1. `Layers` owns the stage (`.pk-design-stage`), the paper box (`.pk-spread.pk-design-paper`, slots `under`, `masters`, then `paper`) and the over layer (`.pk-design-over`), in today's DOM order. Frames are boxes (`Frame & { id }`) and `angles`; the stage size is a prop defaulting to `DESIGN_SIZE`.
2. Slots that sit on a turned frame are built by the caller with the exported `Turned`: `crop` is `{ id, pale?, box }` (the pale extent under the frames' boxes, the `CropBox` after the outlines); `typing` is a function of the frame showing handles and its set, so `TextOver`'s mark stays as today; `carried` (null when none) hides the selection lines while given.
3. `CropBox` has no image of its own today (the surface's `PhotoExtent` draws the pale photo): `picture` is drawn in the extent's box under the corners when given; none from the kit.
4. `boundsOf`, `angleOf`, `LABEL_ROOM_PX` move to `design/types.ts` (pure); the demo modules re-export them.
5. Door lines need `DESIGN_MODULES` in `check-polka-tree.mjs` (off limits): held back, named in the PR body.

## Touch-set & Test Plan

- Files: `uikit/src/design/DesignSurface/{Layers,DesignTable,DesignSurface,CropBox}.tsx`, `uikit/src/design/CarriedCopy/CarriedCopy.tsx`, `uikit/src/design/types.ts`, `uikit/src/design/types.test.ts`, `uikit/src/design/demo/{drag,snap,state}.ts` (re-exports).
- Reuse: `Turned`, `openEdges`, `handleSet`, `turnPoint` as today.
- Tests: unit for the moved `boundsOf` / `angleOf`; the built `uikit/dist/style.css` compared byte for byte with main; the kit design e2e specs (DesignSurface, pk-design, carried, crop) unedited.
