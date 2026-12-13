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

/** The spine type's floor. */
export const SPINE_MIN = 11

/** The spine's type before it is fitted (Studio switch-accept C1, replacing rd-cover 4.1's "never over the front
 *  title's size"): 55 % of its width, never under 11 px, never over the larger of 3.5 % of the front's width and
 *  3.3 % of the cover's height; the same on all four designs; to 0.1 px. */
export const spineType = (spine: number, face: number, height: number) =>
  tenth(Math.min(Math.max(SPINE_MIN, 0.55 * spine), Math.max(0.035 * face, 0.033 * height)))

/** The spine's type fitted to its run: from `start`, while the text's run at a size (`run`) is longer than `room`
 *  (90 % of the spine's height) the size goes down by 0.1 px, to 11 px at least; a text still longer at 11 px is cut.
 *  `run` grows with the size, so the first try is the room's share and the steps then find the largest size that
 *  fits, as stepping down from `start` would. */
export function fitSpineType(start: number, room: number, run: (size: number) => number): number {
  const first = run(start)
  if (first <= room || start <= SPINE_MIN) return start
  let size = Math.max(SPINE_MIN, Math.min(start, tenth(Math.floor((start * room * 10) / first) / 10)))
  while (size < start && run(tenth(size + 0.1)) <= room) size = tenth(size + 0.1)
  while (size > SPINE_MIN && run(size) > room) size = tenth(size - 0.1)
  return size
}
