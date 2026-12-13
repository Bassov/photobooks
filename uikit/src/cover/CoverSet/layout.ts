/* The cover's size in any window (Designer spec rd-cover 4.1, D10.11: the faces shrink). Studio `_cover.js`
   `coverSet`: the faces' widths are drawn to 0.1 px and the set's box is a whole pixel wide when it is centred. */

/** The sample book's page in mm (28 × 21 cm). */
export const PAGE_MM = { w: 280, h: 210 } as const

/** The gap between back, spine and front. */
export const GAP = 10

export interface CoverLayout {
  /** The faces' height. */
  height: number
  /** Front and back width; the spine's. */
  face: number
  spine: number
  /** The set's place on the table. */
  left: number
  top: number
}

const tenth = (n: number) => Math.round(n * 10) / 10

/** The set on a table `tableW` × `tableH` for a page `pageW` × `pageH` mm and a spine `spineMm` wide. */
export function coverLayout(tableW: number, tableH: number, pageW: number, pageH: number, spineMm: number): CoverLayout {
  const height = Math.max(0, Math.floor(Math.min(tableH - 152, (tableW - 76) / ((2 * pageW + spineMm) / pageH))))
  const face = tenth((pageW / pageH) * height)
  const spine = tenth((spineMm / pageH) * height)
  const width = Math.round(2 * face + spine + 2 * GAP)
  return {
    height,
    face,
    spine,
    left: Math.round((tableW - width) / 2),
    top: Math.round((tableH - 110 - height) / 2),
  }
}

/** The spine's type: 55 % of its width, never under 11 px and never over the front title's size; to 0.1 px. */
export const spineType = (spine: number, title: number) => tenth(Math.min(Math.max(11, 0.55 * spine), title))
