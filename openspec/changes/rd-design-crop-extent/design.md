## Decisions

1. `extentOf` is a pure export of `PhotoInFrame.tsx` beside `panned`, spec rd-design-3 §2.1 step by step.
2. The file's ratio is not in the `Photo` model: `usePhotoRatio(src)` (in `PhotoExtent.tsx`) reads it from the
   browser's cached `paperSrc` image (a module map keeps it, so later Crops draw at once); no new worker or decode
   path. `PhotoExtent` and `CropBox` both take the extent from it.
3. A styled frame's photo box is `.pk-slot-in`'s: DesignSurface shrinks the frame by `mat · mm + lw` as
   SpreadPaper.css does; `aspect` is that box's px ratio.
4. Order in `.pk-design-over`: the extent first (no pointer events); `CropBox` adds a `[data-crop]` box of the
   extent before the frame's own, one drag, `photoUnder` at the frame box's middle, wheel on the frame box only.
5. Look: kit token `--ink` for the 1 px line (`--pk-px`), opacity 0.3 as the spec; skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                    | Why                               |
| ------------------------------------------------------- | --------------------------------- |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.tsx`     | `extentOf`                        |
| `uikit/next/src/book/PhotoInFrame/PhotoInFrame.test.ts` | PD10, quarter turn, flip, contain |
| `uikit/next/src/book/PhotoExtent/PhotoExtent.tsx`       | new layer, ratio hook             |
| `uikit/next/src/book/PhotoExtent/PhotoExtent.css`       | pale hole, line                   |
| `uikit/next/src/design/DesignSurface/DesignSurface.tsx` | order, styled box                 |
| `uikit/next/src/design/DesignSurface/DesignSurface.css` | extent press box wrapper          |
| `uikit/next/src/design/DesignSurface/CropBox.tsx`       | extent press box                  |
| `e2e/kit-next-design-crop.spec.ts`                      | checks 1, 3; old pins             |

- Reuse: `straightenScale`, `paperSrc`, `place`, `Turned`, `middleOf`, `photoUnder`, `e2e/fixtures/paintProbe`.
- Tests: unit `extentOf` against SlotPhoto's CSS maths; e2e per the roadmap Done when.
