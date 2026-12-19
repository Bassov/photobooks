/** What a whole-book endpaper cell knows of the picture it draws: its box, the thumb's own size, the sheet's crop. */
export interface CellPicture {
  /** The cell's box in css px (0 until measured). */
  boxWidth: number
  boxHeight: number
  /** The thumb's natural size in px. */
  naturalWidth: number
  naturalHeight: number
  /** The crop's magnification in percent (100 = as laid). */
  percent: number
  /** Quarter turns: an odd one draws the picture across the box turned. */
  turn: number
  dpr: number
}

/**
 * Whether the thumb drawn in the cell is stretched past its own pixels (M346): the picture covers the box
 * (`object-fit: cover`, the turned box for an odd quarter turn), then the crop zooms it, then the screen draws it at
 * `dpr`. Only then does the cell need its sheet's sharp file; a picture that fits in the thumb stays the thumb, so
 * the whole book does not decode and raster a 2560 px file into a cell a few hundred px wide.
 * A box not measured yet draws nothing past the thumb (the cell is measured before its first paint).
 */
export function thumbBlownUp(p: CellPicture): boolean {
  if (p.boxWidth <= 0 || p.boxHeight <= 0) return false
  const odd = p.turn % 2 !== 0
  const w = odd ? p.boxHeight : p.boxWidth
  const h = odd ? p.boxWidth : p.boxHeight
  const cover = Math.max(w / p.naturalWidth, h / p.naturalHeight)
  return cover * (p.percent / 100) * p.dpr > 1
}
