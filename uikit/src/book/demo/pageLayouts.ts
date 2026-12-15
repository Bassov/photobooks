import type { Frame, Layout } from "../types"

/* The layouts of ONE page of the sample (Designer Spec rd-prod-w2-2 §4; Studio `screens/_pagesheet.js`
   `pageLayouts`, `pageTemplates`, board `84` `OWN`): the first and the last page of the single sample. Frames are
   fractions of the page (x, y from its top-left corner). The page is 280 × 210 mm, its margins 18 outside, 21 on the
   bound edge, 18 at the top and the bottom, gutters 5: a left-hand page (the last) has its bound edge at the right,
   a right-hand page (page 1) at the left, so every frame of page 1 stands 3 mm further right. Sample data. */

/** The page in millimetres. */
export const PAGE_MM = { w: 280, h: 210 }

/** A page's side: `left` (the book's last page), `right` (page 1). */
export type PageSide = "left" | "right"

const OUT = 18
const IN = 21
const TOP = 18
const GUTTER = 5

interface Mm {
  x: number
  y: number
  w: number
  h: number
}

const frameOf = (b: Mm): Frame => ({ x: b.x / PAGE_MM.w, y: b.y / PAGE_MM.h, w: b.w / PAGE_MM.w, h: b.h / PAGE_MM.h })

/** The page inside its margins. */
const contentOf = (side: PageSide): Mm => ({
  x: side === "left" ? OUT : IN,
  y: TOP,
  w: PAGE_MM.w - OUT - IN,
  h: PAGE_MM.h - 2 * TOP,
})

/** `n` columns of `b`, a gutter apart. */
function cols(b: Mm, n: number): Mm[] {
  const w = (b.w - (n - 1) * GUTTER) / n
  return Array.from({ length: n }, (_, k) => ({ ...b, x: b.x + k * (w + GUTTER), w }))
}

/** The two rows of `b`, a gutter apart. */
function rows(b: Mm): [Mm, Mm] {
  const h = (b.h - GUTTER) / 2
  return [
    { ...b, h },
    { ...b, y: b.y + h + GUTTER, h },
  ]
}

/** The largest box of `ratio` (width to height) inside `b`, centred: the engine's fitAspect. */
function fit(b: Mm, ratio: number): Mm {
  const w = Math.min(b.w, b.h * ratio)
  const h = w / ratio
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }
}

/** The ten layouts of the Layouts sheet as the engine lays each on one page of `side` (the product's ids, the
 *  kit's names), in the sheet's order: by the number of frames, upward, stable. On one page `One per page` is the
 *  page inside its margins and `Framed single` its right-hand column (rd-prod-w2-2 §2). */
export function pageLayouts(side: PageSide): readonly Layout[] {
  const c = contentOf(side)
  const [left, right] = cols(c, 2) as [Mm, Mm]
  const [top, bottom] = rows(c)
  const all: readonly (readonly [string, string, readonly Mm[]])[] = [
    ["full-bleed", "Full bleed", [{ x: 0, y: 0, w: PAGE_MM.w, h: PAGE_MM.h }]],
    ["one-per-page", "One per page", [c]],
    ["hero-two", "Hero + two", [left, ...rows(right)]],
    ["hero-grid", "Hero + grid", [left, ...rows(right).flatMap((b) => cols(b, 2))]],
    ["panorama", "Panorama", [fit(c, 7 / 2)]],
    ["three-across", "Three across", cols(c, 3).map((b) => fit(b, 1))],
    ["framed-single", "Framed single", [right]],
    [
      "offset-pair",
      "Offset pair",
      [
        { ...left, h: left.h * 0.7 },
        { ...right, y: right.y + right.h * 0.3, h: right.h * 0.7 },
      ],
    ],
    ["two-portraits", "Two portraits", [fit(left, 3 / 4), fit(right, 3 / 4)]],
    ["landscape-two-portraits", "Landscape + two portraits", [fit(top, 3 / 2), ...cols(bottom, 2).map((b) => fit(b, 3 / 4))]],
  ]
  const layouts = all.map(([id, name, boxes]): Layout => ({ id, name, frames: boxes.map(frameOf) }))
  // Array.prototype.sort is stable: equal counts keep the order above
  return [...layouts].sort((a, b) => a.frames.length - b.frames.length)
}

/** The page's grid row height (6 × 4 cells inside the margins). */
const ROW = (PAGE_MM.h - 2 * TOP - 3 * GUTTER) / 4
const rowY = (r: number) => TOP + r * (ROW + GUTTER)
const spanH = (n: number) => n * ROW + (n - 1) * GUTTER

/** The person's templates saved from a single page (the sample's two, from a left-hand page): a photograph over the
 *  upper three rows of the grid, and one over the lower two. */
export const PAGE_TEMPLATES: readonly Layout[] = [
  {
    id: "last-page",
    name: "Last page",
    frames: [frameOf({ x: OUT, y: rowY(0), w: PAGE_MM.w - OUT - IN, h: spanH(3) })],
  },
  {
    id: "title-strip",
    name: "Title strip",
    frames: [frameOf({ x: OUT, y: rowY(2), w: PAGE_MM.w - OUT - IN, h: spanH(2) })],
  },
]

/** `Contact sheet` on one page: `cols` × `rows` equal frames, `gap` (mm) apart, `margin` (mm) from the outside, top
 *  and bottom edges and `margin + 3` from the bound edge (the sample's 21 at 18), in reading order. */
export function pageContactSheet(side: PageSide, cols: number, rows: number, margin: number, gap: number): Layout {
  const bound = margin + (IN - OUT)
  const x0 = side === "left" ? margin : bound
  const w = (PAGE_MM.w - margin - bound - (cols - 1) * gap) / cols
  const h = (PAGE_MM.h - 2 * margin - (rows - 1) * gap) / rows
  const frames: Frame[] = []
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      frames.push(frameOf({ x: x0 + k * (w + gap), y: margin + r * (h + gap), w, h }))
    }
  }
  return { id: `contact-${String(cols)}x${String(rows)}`, name: "Contact sheet", frames }
}

/** Four frames drawn by hand on the last page (board `84` `OWN`): the page's own arrangement, `Custom, 4 frames`. */
export const PAGE_OWN: readonly Frame[] = (() => {
  const c = contentOf("left")
  return [
    { x: c.x, y: c.y, w: c.w * 0.38, h: c.h },
    { x: c.x + c.w * 0.42, y: c.y, w: c.w * 0.58, h: c.h * 0.3 },
    { x: c.x + c.w * 0.42, y: c.y + c.h * 0.36, w: c.w * 0.27, h: c.h * 0.64 },
    { x: c.x + c.w * 0.73, y: c.y + c.h * 0.36, w: c.w * 0.27, h: c.h * 0.3 },
  ].map(frameOf)
})()
