## Decisions

1. `sized` is pure, beside `extentOf`/`panned`: the zoom from the drag projected on the corner's diagonal, the kept
   point restored by `panned` (room first, then the photo's slack), 12 halvings when it cannot hold within 0.25 px.
2. `ExtentCorners` (in `PhotoExtent.tsx`) renders the hits; `CropBox` puts them inside its extent press box (last
   over the frame, `[data-crop]` ancestor) and owns the drag, so `PhotoExtent` stays press-free for B25 to reuse.
3. `data-sizing` is set on `.pk-design-table` at the press and removed at release/unmount; CSS `!important` cursor
   as `.pk-turning`.
4. PD12 needs Fit at the start: `DesignStart.fits` seeds `DesignDemo`'s looks.
5. The Zoom slider gets `Math.round(crop.zoom)`; the crop keeps 0.01 %.
6. Tokens: corners reuse the kit `.pk-handle` look (`--surface`, `--ink`, `--pk-px`) plus `border-radius: 50%`.

## Touch-set & Test Plan

| Path                                                          |
| ------------------------------------------------------------- |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.tsx`           |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.test.ts`       |
| `uikit/next/src/book/PhotoExtent/PhotoExtent.tsx`             |
| `uikit/next/src/book/PhotoExtent/PhotoExtent.css`             |
| `uikit/next/src/design/DesignSurface/CropBox.tsx`             |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx`       |
| `uikit/next/src/design/DesignSurface/DesignSurface.css`       |
| `uikit/next/src/design/Inspector/PhotoSection.tsx`            |
| `uikit/next/src/design/demo/state.ts`                         |
| `uikit/next/src/design/demo/DesignDemo.tsx`                   |
| `uikit/next/src/design/scenarios/photos-in-design/10-crop.ts` |
| `uikit/next/src/pages/rd-design.ts`                           |
| `uikit/next/src/book/demo/BookDemo.tsx`                       |
| `e2e/kit-next-design-crop.spec.ts`                            |
| `e2e/kit-next-book-arrange-photo.spec.ts`                     |

- Reuse: `extentOf`, `panned`, `alongFrame`, `.pk-handle` rule values, `paintProbe`.
- Unit: `sized` (PD10 se out/in, Alt, 0.01 %, turned frame, contain). e2e: checks 1 (corners + paint), 2, 5, PD11–PD13.
