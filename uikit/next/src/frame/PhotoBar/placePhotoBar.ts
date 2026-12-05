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

function overlapsX(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width
}
