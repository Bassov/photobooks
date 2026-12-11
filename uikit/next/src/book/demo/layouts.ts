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

/** The columns × rows of a `Contact sheet` layout by its id (`contact-3x2`); null for any other layout. */
export function gridOf(id: string): { cols: number; rows: number } | null {
  const m = /^contact-(\d+)x(\d+)$/.exec(id)
  return m ? { cols: Number(m[1]), rows: Number(m[2]) } : null
}

/** The gutter kept between a layout's frame and a text frame: the grid's 5 mm. */
const CLEAR = { x: 5 / SPREAD_MM.w, y: 5 / SPREAD_MM.h }

const overlaps = (a: Frame, b: Frame) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** `f` cut clear of the text frame `t`, a gutter away: the biggest of its parts below, above, right and left of
 *  `t` (below first on a tie); `f` itself when `t` leaves none of it. */
function cut(f: Frame, t: Frame): Frame {
  const top = t.y + t.h + CLEAR.y
  const side = t.x + t.w + CLEAR.x
  const parts: Frame[] = [
    { x: f.x, y: top, w: f.w, h: f.y + f.h - top },
    { x: f.x, y: f.y, w: f.w, h: t.y - CLEAR.y - f.y },
    { x: side, y: f.y, w: f.x + f.w - side, h: f.h },
    { x: f.x, y: f.y, w: t.x - CLEAR.x - f.x, h: f.h },
  ]
  let best: Frame | null = null
  for (const p of parts) {
    if (p.w > 0 && p.h > 0 && (!best || p.w * p.h > best.w * best.h)) best = p
  }
  return best ?? f
}

/** A `Contact sheet` grid laid out anew below the text frames across its top band (those that start at or above
 *  its top, as pages 7–8's title): the same cols × rows equal frames and gaps, from a gutter under the lowest such
 *  text frame down to the grid's bottom. The same layout when no text frame lies across its top band or no room
 *  is left under it. */
function gridBelow(layout: Layout, grid: { cols: number; rows: number }, texts: readonly Frame[]): Layout {
  const fs = layout.frames
  const first = fs[0]
  const last = fs[fs.length - 1]
  if (!first || !last) return layout
  const box = { x: first.x, y: first.y, w: last.x + last.w - first.x, h: last.y + last.h - first.y }
  let top = box.y
  for (const t of texts) {
    if (t.y <= box.y && overlaps(t, box)) top = Math.max(top, t.y + t.h + CLEAR.y)
  }
  const gy = grid.rows > 1 ? (fs[grid.cols]?.y ?? 0) - first.y - first.h : 0
  const h = (box.y + box.h - top - (grid.rows - 1) * gy) / grid.rows
  if (top === box.y || h <= 0) return layout
  const frames = fs.map((f, i) => ({ ...f, y: top + Math.floor(i / grid.cols) * (h + gy), h }))
  return { ...layout, frames }
}

/** `layout` on a spread with these text frames: each frame that runs under one is cut clear of it (the photo
 *  starts under the title), as `Hero + grid` leaves pages 7–8's title clear. `Contact sheet` keeps its grid of
 *  equal frames inside the margins (rd-book 4.6): it is laid out below a text frame across its top band first,
 *  and only a frame still under a text frame (a Body frame lower down) is cut. The same layout when none runs
 *  under a text frame. */
export function clearOf(layout: Layout, texts: readonly Frame[]): Layout {
  const grid = gridOf(layout.id)
  const base = grid ? gridBelow(layout, grid, texts) : layout
  let changed = base !== layout
  const frames = base.frames.map((f) => {
    let out = f
    for (const t of texts) {
      if (overlaps(out, t)) out = cut(out, t)
    }
    if (out !== f) changed = true
    return out
  })
  return changed ? { ...layout, frames } : layout
}

/** A layout by its id. */
export function layoutById(id: string): Layout {
  const found = LAYOUTS.find((l) => l.id === id)
  if (!found) throw new Error(`no layout ${id}`)
  return found
}
