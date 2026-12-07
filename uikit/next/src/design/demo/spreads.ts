import { BOOK, FOCUS, type Photo } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"

/* The spreads Design shows (Designer spec rd-design 2, 7 D1; Studio kit.js `G`, `F`, `GRID`, `masterInto`,
   `TEXT_LINES`, screens `05-finetune-frame` and `06c-finetune-plain`). Everything is a fraction of the spread
   (x, y from its top-left corner); the grid's numbers are millimetres of the 560 × 210 mm spread. Pages 7–8 are
   rd-book's `Hero + grid` with its photos, the text frame and the grid on whole millimetres (18 outside, 21
   inside, gutters 5), as the mock-ups draw them. Pages 11–12 take everything from master A (`06c`); their two
   photos are read off its shot. Sample data. */

export const SPREAD_MM = { w: 560, h: 210 } as const

/** A frame on the spread: a photo, an empty frame, or text set in its lines. */
export interface DesignFrame extends Frame {
  id: string
  kind: "photo" | "empty" | "text"
  photo?: Photo
  /** A text frame's lines as the frame breaks them; only whole lines are drawn. */
  lines?: readonly string[]
  /** A text frame's style (D16): `title` when not named, `body` for the frames the Text tool makes. */
  textStyle?: "title" | "body" | "caption"
  /** A text frame's alignment (D17): left when not named. */
  align?: "left" | "center" | "right"
  /** The photo frame its live parts speak of (D17, `From photo`) and what they say (`demo/typing.ts` `liveValues`). */
  from?: string
  values?: Readonly<Partial<Record<string, string>>>
}

/** The layout grid of a page pair, in millimetres. */
export interface DesignGrid {
  cols: number
  rows: number
  gutter: number
  rowGap: number
  margins: { top: number; bottom: number; inside: number; outside: number }
}

/** Something the master adds to the spread (a running head, a page number), drawn behind the photographs. */
export interface MasterItemData {
  id: string
  kind: "head" | "number"
  /** The anchor: the left edge (or the right edge with `side: "r"`), and the item's middle line. */
  x: number
  y: number
  side: "l" | "r"
  text: string
  /** The tag beside it: `A`, or spelled out (`from master A`). */
  tag: string
  /** Changed on this spread (rd-masters M13): the tag's `changed` look. */
  changed?: boolean
}

/** A guide (Designer spec rd-design 3 `GuideLine`, 4.10): `v` stands upright at `at` of the spread's width, `h` lies
 *  across at `at` of its height. A master's guide is `locked`: it does not move on the spread. */
export interface DesignGuide {
  id: string
  axis: "v" | "h"
  at: number
  locked?: boolean
}

export interface DesignSpread {
  /** Index in the sample book: 3 is pages 7–8. */
  index: number
  pages: string
  frames: readonly DesignFrame[]
  master: "A" | null
  items: readonly MasterItemData[]
  grid: DesignGrid
  /** The spread's own guides. */
  guides: readonly DesignGuide[]
}

/** The running head of master A (kit.js `HEAD`). */
export const HEAD = "Oahu, February 2026"

/** Pages 7–8's grid (kit.js `G`, `GRID`): 6 × 4 a page in 18 mm outer, 21 mm inner margins, 5 mm gutters. */
const GRID_7_8: DesignGrid = { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 21, outside: 18 } }
/** Master A's grid as pages 11–12 read it (`06c`'s inspector: 6 × 4, 5 mm, margins 18). */
const GRID_A: DesignGrid = { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }

/** Left edge of a page's column, top of its row, and their spans (kit.js `colX`, `rowY`, `spanW`, `spanH`). */
export function gridOf(g: DesignGrid) {
  const { top, bottom, inside, outside } = g.margins
  const pageW = SPREAD_MM.w / 2 - inside - outside
  const pageH = SPREAD_MM.h - top - bottom
  const colW = (pageW - (g.cols - 1) * g.gutter) / g.cols
  const rowH = (pageH - (g.rows - 1) * g.rowGap) / g.rows
  const fx = (mm: number) => mm / SPREAD_MM.w
  const fy = (mm: number) => mm / SPREAD_MM.h
  return {
    /** The margin box of a page (0 left, 1 right). */
    box: (side: 0 | 1): Frame => ({
      x: fx(side ? SPREAD_MM.w / 2 + inside : outside),
      y: fy(top),
      w: fx(pageW),
      h: fy(pageH),
    }),
    colX: (side: 0 | 1, k: number) => fx((side ? SPREAD_MM.w / 2 + inside : outside) + k * (colW + g.gutter)),
    rowY: (r: number) => fy(top + r * (rowH + g.rowGap)),
    spanW: (n: number) => fx(n * colW + (n - 1) * g.gutter),
    spanH: (n: number) => fy(n * rowH + (n - 1) * g.rowGap),
    colW: fx(colW),
    rowH: fy(rowH),
    gutter: fx(g.gutter),
    rowGap: fy(g.rowGap),
  }
}

const g78 = gridOf(GRID_7_8)
const focus = BOOK.spreads[FOCUS]
/** Pages 7–8's photo frames in the layout's order (a layout stepped to by key keeps them: D19). */
export const FOCUS_IDS: readonly string[] = ["hero", "s1", "s2", "tall", "hand-1"]

/** The text frame on page 8: the title in the serif; two lines fit, the third is not drawn (kit.js `TEXT_LINES`). */
export const TEXT_LINES = ["Under the break at", "Waimea. 9 February", "2026"] as const

/** The master's items on a spread (kit.js `masterInto`): heads at 0.52 of the top margin, numbers at 0.52 of the
 *  bottom one. On pages 7–8 the left head was moved to column 3 and the right page number is hidden. */
function masterItems(index: number, headX: number | null): MasterItemData[] {
  const mx = 18 / SPREAD_MM.w
  const my = 18 / SPREAD_MM.h
  const yT = my * 0.52
  const yB = 1 - my * 0.52
  const items: MasterItemData[] = [
    { id: "head-l", kind: "head", x: headX ?? mx, y: yT, side: "l", text: HEAD, tag: headX === null ? "A" : "from master A" },
    { id: "head-r", kind: "head", x: 1 - mx, y: yT, side: "r", text: HEAD, tag: "A" },
    { id: "number-l", kind: "number", x: mx, y: yB, side: "l", text: String(index * 2 + 1), tag: "A" },
  ]
  if (headX === null)
    items.push({ id: "number-r", kind: "number", x: 1 - mx, y: yB, side: "r", text: String(index * 2 + 2), tag: "A" })
  return items
}

const spread78: DesignSpread = {
  index: FOCUS,
  pages: focus.pages,
  frames: [
    ...focus.layout.frames.map(
      (f, i): DesignFrame => {
        const photo = focus.photos[i] ?? undefined
        return { ...f, id: FOCUS_IDS[i] ?? `frame-${String(i)}`, kind: photo ? "photo" : "empty", photo }
      },
    ),
    { id: "text", kind: "text", x: g78.colX(1, 0), y: g78.rowY(0), w: g78.spanW(3), h: g78.spanH(1), lines: TEXT_LINES },
  ],
  master: "A",
  items: masterItems(FOCUS, g78.colX(0, 2)),
  grid: GRID_7_8,
  // kit.js `GUIDES`: the tall photo's left edge, the hero's bottom (every mock-up of pages 7–8 draws them)
  guides: [
    { id: "guide-v", axis: "v", at: g78.colX(1, 3) },
    { id: "guide-h", axis: "h", at: g78.rowY(0) + g78.spanH(2) },
  ],
}

const photo = (nn: string, alt: string): Photo => ({
  id: `salt-water/${nn}`,
  src: `./tiles/salt-water-${nn}.webp`,
  alt,
  focus: { x: 0.5, y: 0.5 },
})

/** Pages 11–12 (`06c`): one photo a page as the engine lays them, read off the shot. */
const spread1112: DesignSpread = {
  index: 5,
  pages: "11–12",
  frames: [
    { id: "p11", kind: "photo", x: 0.0928, y: 0.1692, w: 0.3097, h: 0.6212, photo: photo("05", "A turtle over the sand") },
    { id: "p12", kind: "photo", x: 0.5436, y: 0.0859, w: 0.4186, h: 0.8283, photo: photo("13", "A diver going down") },
  ],
  master: "A",
  items: masterItems(5, null),
  grid: GRID_A,
  guides: [],
}

/** The spreads Design has drawn, by their index in the book. */
export const SPREADS: Readonly<Record<number, DesignSpread>> = { [FOCUS]: spread78, 5: spread1112 }

/** A spread by its index; pages 7–8 when the book has no Design drawing of it. */
export const spreadAt = (index: number): DesignSpread => SPREADS[index] ?? spread78

/** A spread of the sample book as Design shows it (D18: a placed photo's click goes there): Design's drawing, else
 *  the engine's plan of it (`book/demo/book.ts`) on master A, its frames `frame-1`, `frame-2`… in the plan's order;
 *  pages 7–8 past the book's end. */
export function bookSpread(index: number): DesignSpread {
  const drawn = SPREADS[index]
  const s = BOOK.spreads[index]
  if (drawn || !s) return drawn ?? spread78
  return {
    index,
    pages: s.pages,
    frames: s.layout.frames.map((f, i): DesignFrame => {
      const photo = s.photos[i] ?? undefined
      return { ...f, id: `frame-${String(i + 1)}`, kind: photo ? "photo" : "empty", photo }
    }),
    master: "A",
    items: masterItems(index, null),
    grid: GRID_A,
    guides: [],
  }
}
