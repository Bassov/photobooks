/** A box in one coordinate space (the viewport's, as `getBoundingClientRect` gives it). */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type PhotoBarPlace = "lower" | "upper"

/** The bar stands this far inside the photo's lower (or upper) edge (hand-off 4.7). */
export const BAR_INSET = 10
/** Clear space the bar keeps from the table's sides (spec rd-frame 4.7, Designer decision). */
export const TABLE_CLEAR = 8
/** Closer than this to the bar under the spread, the bar moves to the upper edge. */
export const AVOID_GAP = 12

/** Where the photo bar stands (spec rd-frame 4.7): centred on the photo, its lower edge 10 px above the photo's;
 *  wider than the photo it keeps its width and centre, clamped to the table 8 px clear; inside the upper edge,
 *  10 px down, when the photo's lower edge is outside the table or less than 12 px above `avoid` (the bar under
 *  the spread). `x`, `y` are the bar's top-left corner in the table's box. */
export function placePhotoBar(
  photo: Box,
  table: Box,
  bar: { width: number; height: number },
  avoid: Box | null,
): { x: number; y: number; place: PhotoBarPlace } {
  const bottom = photo.y + photo.height
  const under = avoid !== null && overlapsX(photo, avoid) && avoid.y - bottom < AVOID_GAP
  const place: PhotoBarPlace = bottom > table.y + table.height || under ? "upper" : "lower"
  const y = place === "upper" ? photo.y + BAR_INSET : bottom - BAR_INSET - bar.height
  const centred = photo.x + photo.width / 2 - bar.width / 2
  const max = table.x + table.width - TABLE_CLEAR - bar.width
  const x = Math.max(table.x + TABLE_CLEAR, Math.min(centred, max))
  return { x: x - table.x, y: y - table.y, place }
}

/** The level box a bar is placed by (Designer spec rd-demo-1 4.3): the frame's box (fractions of the spread) on
 *  the paper's rect, never the turned ring's bounding box. Turned nearer an odd number of quarters (past 45° and up
 *  to 135° either way, the angle taken within −180…180; hand-off 4.3: 45° itself is still level), its width and
 *  height swap about the same middle. */
export function levelBox(frame: { x: number; y: number; w: number; h: number }, paper: Box, angle: number): Box {
  const width = frame.w * paper.width
  const height = frame.h * paper.height
  const cx = paper.x + (frame.x + frame.w / 2) * paper.width
  const cy = paper.y + (frame.y + frame.h / 2) * paper.height
  const turn = Math.abs(((((angle + 180) % 360) + 360) % 360) - 180)
  const [w, h] = turn > 45 && turn <= 135 ? [height, width] : [width, height]
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h }
}

function overlapsX(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width
}
