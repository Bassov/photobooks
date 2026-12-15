import type { SlotLook } from "../../book/SpreadPaper/Slot"

/* The product's numbers the kit repeats (Designer spec rd-design 1 and 4.7). Copied, never imported: the kit does
   not reach into `src/`. Pure: no sample data (`design/demo/limits.ts` re-exports them with the paper's colours). */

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

/** A frame style's three numbers in mm: the mat, the line (the product's Stroke), the corners (Corner radius); the
 *  paper's `SlotLook`. */
export type StyleLook = SlotLook

/** The built-in styles (`src/core/ops/frameLook.ts` `frameStylePresets`): White mat `matMm` 3 `#ffffff`, Hairline
 *  `strokeMm` 0.3 `#1c1b1a`, Soft corners `cornerRadiusMm` 4; what a preset leaves out is 0. */
export const BUILT_IN_STYLES: readonly { id: string; name: string; look: StyleLook }[] = [
  { id: "white-mat", name: "White mat", look: { mat: 3, line: 0, corners: 0 } },
  { id: "hairline", name: "Hairline", look: { mat: 0, line: 0.3, corners: 0 } },
  { id: "soft-corners", name: "Soft corners", look: { mat: 0, line: 0, corners: 4 } },
]

/** The style numbers' ranges in mm, the product's (`src/editor/FrameLookSections.tsx`: Mat 0–10, Stroke 0–2, Corner
 *  radius 0–12; rd-prod-w3 KD6, Designer decision): clamped on leaving. */
export const STYLE_RANGES: Readonly<Record<keyof StyleLook, { min: number; max: number }>> = {
  mat: { min: 0, max: 10 },
  line: { min: 0, max: 2 },
  corners: { min: 0, max: 12 },
}
