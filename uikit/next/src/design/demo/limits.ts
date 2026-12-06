/* The product's numbers the kit repeats (Designer spec rd-design 1 and 4.7). Copied, never imported: the kit does
   not reach into `src/`. */

/** Photo zoom in its frame, 100 % to 400 % (`src/editor/FitCropSection.tsx` `ZOOM_MIN` 1, `ZOOM_MAX` 4,
 *  `ZOOM_STEP` 0.01), in per cent. */
export const ZOOM_MIN = 100
export const ZOOM_MAX = 400
export const ZOOM_STEP = 1

/** Straighten, either way (`src/editor/photoRotate.ts` `STRAIGHTEN_LIMIT_DEG` 45; `src/editor/PhotoRotateSection.tsx`
 *  `STEP_DEG` 0.5). */
export const STRAIGHTEN_LIMIT = 45
export const STRAIGHTEN_STEP = 0.5

/** A frame keeps this much of itself on the spread when X or Y is typed; W and H start here (spec 4.7). */
export const KEEP_MM = 5
