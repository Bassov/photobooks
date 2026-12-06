/* The ten layouts of the Layouts sheet (Studio editor/full/screens/04-layouts.js `LAYOUTS`, in its order and
   words). Frames are fractions of the spread (x, y from its top-left corner). `Hero + grid` is the frames pages
   7–8 really have (kit.js `F`, `REAL_SLOTS`): a 560 × 210 mm spread, 6 × 4 cells a page inside 18 mm outer,
   21 mm inner margins, 5 mm gutters. Sample data. */

export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

export interface Layout {
  id: string
  name: string
  frames: readonly Frame[]
}

/** A frame on the left page, the right page, or across the spread, in fractions of that page or spread. */
const L = (x: number, y: number, w: number, h: number): Frame => ({ x: x / 2, y, w: w / 2, h })
const R = (x: number, y: number, w: number, h: number): Frame => ({ x: 0.5 + x / 2, y, w: w / 2, h })
const S = (x: number, y: number, w: number, h: number): Frame => ({ x, y, w, h })

/** The grid of pages 7–8 (kit.js `G`, `GRID`). */
const G = { mx: 18 / 560, mi: 21 / 560, my: 18 / 210, gx: 5 / 560, gy: 5 / 210 }
const colW = (0.5 - G.mx - G.mi - 5 * G.gx) / 6
const rowH = (1 - 2 * G.my - 3 * G.gy) / 4
/** Columns `col`… (`cols` wide) and rows `row`… (`rows` tall) of a page's 6 × 4 grid. */
const cell = (side: 0 | 1, col: number, row: number, cols: number, rows: number): Frame => ({
  x: (side ? 0.5 + G.mi : G.mx) + col * (colW + G.gx),
  y: G.my + row * (rowH + G.gy),
  w: cols * colW + (cols - 1) * G.gx,
  h: rows * rowH + (rows - 1) * G.gy,
})

export const LAYOUTS: readonly Layout[] = [
  { id: "full-bleed", name: "Full bleed", frames: [S(0, 0, 1, 1)] },
  { id: "one-per-page", name: "One per page", frames: [L(0.12, 0.16, 0.76, 0.68), R(0.12, 0.16, 0.76, 0.68)] },
  {
    id: "hero-two",
    name: "Hero + two",
    frames: [L(0.08, 0.1, 0.84, 0.8), R(0.2, 0.1, 0.6, 0.37), R(0.2, 0.53, 0.6, 0.37)],
  },
  {
    id: "hero-grid",
    name: "Hero + grid",
    frames: [cell(0, 2, 0, 4, 2), cell(0, 2, 2, 2, 2), cell(0, 4, 2, 2, 2), cell(1, 3, 0, 3, 4), cell(1, 0, 2, 2, 2)],
  },
  { id: "panorama", name: "Panorama", frames: [S(0.05, 0.26, 0.9, 0.48)] },
  {
    id: "three-across",
    name: "Three across",
    frames: [S(0.06, 0.24, 0.27, 0.52), S(0.365, 0.24, 0.27, 0.52), S(0.67, 0.24, 0.27, 0.52)],
  },
  { id: "framed-single", name: "Framed single", frames: [R(0.26, 0.26, 0.48, 0.48)] },
  { id: "offset-pair", name: "Offset pair", frames: [L(0.12, 0.12, 0.62, 0.48), R(0.26, 0.4, 0.62, 0.48)] },
  { id: "two-portraits", name: "Two portraits", frames: [L(0.27, 0.12, 0.46, 0.76), R(0.27, 0.12, 0.46, 0.76)] },
  {
    id: "landscape-two-portraits",
    name: "Landscape + two portraits",
    frames: [L(0.1, 0.22, 0.8, 0.56), R(0.12, 0.14, 0.34, 0.72), R(0.54, 0.14, 0.34, 0.72)],
  },
]

/** The book's own templates on the sheet's second tab (Studio `screens/_book.js` `templatesSheet` `MINE`). */
export const TEMPLATES: readonly Layout[] = [
  {
    id: "wave-and-two",
    name: "Wave and two",
    frames: [L(0.1, 0.1, 0.8, 0.5), L(0.1, 0.66, 0.38, 0.24), L(0.52, 0.66, 0.38, 0.24), R(0.14, 0.1, 0.72, 0.8)],
  },
  {
    id: "three-tall",
    name: "Three tall",
    frames: [S(0.07, 0.14, 0.26, 0.72), S(0.37, 0.14, 0.26, 0.72), S(0.67, 0.14, 0.26, 0.72)],
  },
]

/** The layouts of `list` that hold `photos` photos (the sheet's chips: `4` stands for 4 or more); all for `null`. */
export function layoutsFor(photos: number | null, list: readonly Layout[] = LAYOUTS): readonly Layout[] {
  if (photos === null) return list
  return list.filter((l) => (photos >= 4 ? l.frames.length >= 4 : l.frames.length === photos))
}

/** The spread in millimetres (560 × 210: two 28 × 21 cm pages). */
export const SPREAD_MM = { w: 560, h: 210 }

/** `Contact sheet` (hand-off 4.6, Designer spec rd-book 4.6): `cols` × `rows` equal frames across the spread,
 *  inside the Spacing margin (mm) and `gap` (mm) apart, in reading order. */
export function contactSheet(cols: number, rows: number, margin: number, gap: number): Layout {
  const w = (SPREAD_MM.w - 2 * margin - (cols - 1) * gap) / cols
  const h = (SPREAD_MM.h - 2 * margin - (rows - 1) * gap) / rows
  const frames: Frame[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      frames.push({
        x: (margin + c * (w + gap)) / SPREAD_MM.w,
        y: (margin + r * (h + gap)) / SPREAD_MM.h,
        w: w / SPREAD_MM.w,
        h: h / SPREAD_MM.h,
      })
    }
  }
  return { id: `contact-${String(cols)}x${String(rows)}`, name: "Contact sheet", frames }
}

/** A layout by its id. */
export function layoutById(id: string): Layout {
  const found = LAYOUTS.find((l) => l.id === id)
  if (!found) throw new Error(`no layout ${id}`)
  return found
}
