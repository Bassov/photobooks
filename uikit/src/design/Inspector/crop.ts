import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/Slot"

/* The Photo section's controls on the frame's crop (Designer spec demo-behaviour 3.3); `t` = turn mod 4. Pure;
   `design/demo/crop.ts` re-exports them. */

const quarter = (turn: number) => ((turn % 4) + 4) % 4

/** Rotate right (`by` 1) or left (`by` 3): a quarter turn, kept inside the frame (as Arrange's `Rotate`). */
export const rotated = (c: Crop, by: 1 | 3): Crop => clampCrop({ ...c, turn: (quarter(c.turn) + by) % 4 })

/** Flip horizontal (`h`) mirrors what is seen left to right, vertical (`v`) top to bottom: in the photo's own axes
 *  (a quarter turn swaps them), the move and the straighten mirrored with it. */
export function flipped(c: Crop, axis: "h" | "v"): Crop {
  const odd = quarter(c.turn) % 2 === 1
  const own = (axis === "h") !== odd ? "flipH" : "flipV"
  const s = c.straighten ?? 0
  return {
    ...c,
    [own]: !(c[own] ?? false),
    ...(axis === "h" ? { x: -c.x } : { y: -c.y }),
    ...(s === 0 ? {} : { straighten: -s }),
  }
}

/** `Reset crop`: zoom 100 %, not moved, its own focus, level; the turn, the flips and Adjust stay. */
export function cropReset(c: Crop): Crop {
  const next: Crop = { ...c, zoom: 100, x: 0, y: 0, straighten: 0 }
  delete next.focus
  return next
}
