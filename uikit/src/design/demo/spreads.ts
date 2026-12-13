import { BOOK, FOCUS, type Photo, type SampleBook } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import { masterItems as paperItems, TITLE_BOX, TITLE_LINES } from "../../book/demo/paper"
import { HERO_GRID } from "../../book/demo/r2"
import { TRAY } from "../../sample/thailand.data"

/* The spreads Design shows (Designer spec rd-design 2, 7 D1; Designer Spec rd-demo-book 4). Everything is a
   fraction of the spread (x, y from its top-left corner); the grid's numbers are millimetres of the 560 × 210 mm
   spread. Every spread is the sample book's (`book/demo/book.ts`): its frames, its text frames, master A's page
   numbers as the spread shows them. Pages 7–8 keep the grid on whole millimetres (18 outside, 21 inside, gutters 5)
   and the guides on 06's edges. Sample data. */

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
  /** The spread's master's letter (`A`, `B` …), `null` for none. */
  master: string | null
  items: readonly MasterItemData[]
  grid: DesignGrid
  /** The spread's own guides. */
  guides: readonly DesignGuide[]
}

/** Pages 7–8's grid (kit.js `G`, `GRID`): 6 × 4 a page in 18 mm outer, 21 mm inner margins, 5 mm gutters. */
const GRID_7_8: DesignGrid = { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 21, outside: 18 } }
/** Master A's grid as pages 11–12 read it (`06c`'s inspector: 6 × 4, 5 mm, margins 18). */
export const GRID_A: DesignGrid = { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }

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

/** Pages 7–8's photo frames in the layout's order (a layout stepped to by key keeps them: D19). On the book's own
 *  spread the first two: 05 `hero`, 06 `s1`; on `Hero + grid` (`ARRANGED_7_8`) all five: 05 `hero`, 88 `s1`, 89
 *  `s2`, 06 `tall`, the empty `hand-1`. */
export const FOCUS_IDS: readonly string[] = ["hero", "s1", "s2", "tall", "hand-1"]

/** The Title on page 8 (`book/demo/paper.ts` `TITLE_LINES`): two lines fit, the third is not drawn. */
export { TITLE_LINES as TEXT_LINES } from "../../book/demo/paper"

/** The master's page numbers on a spread with Design's tag `A`, the ones the spread hides left out (master A has no
 *  running head, Designer Spec rd-demo-book 4). */
function masterItems(index: number): MasterItemData[] {
  const made = BOOK.spreads[index]?.made?.items
  const items = made
    ? made.map((i) => ({ ...i, text: String(index * 2 + (i.side === "l" ? 1 : 2)) }))
    : paperItems(index, null)
  return items.map((item) => ({ ...item, tag: "A" }))
}

/** The master the sample book gives spread `index` (Designer Spec rd-demo-book 1.3): B on the title spread, none on
 *  the last, A elsewhere. Kept here (not `masters.ts`, which imports this module). */
const masterAt = (index: number): string | null =>
  index === 0 ? "B" : index === BOOK.spreads.length - 1 ? null : "A"

/** Spread `index` of the sample book as Design shows it: its photo frames (`ids`, else `frame-1`, `frame-2`…), its
 *  text frames (`text-1`…) with their style, master A's numbers. */
function designOf(index: number, ids: readonly string[] = [], book: SampleBook = BOOK): DesignSpread | undefined {
  const s = book.spreads[index]
  if (!s) return undefined
  const master = masterAt(index)
  const texts = (s.made?.layers ?? []).flatMap((l): DesignFrame[] =>
    l.kind === "text" ? [{ ...l.box, id: l.id, kind: "text", lines: l.lines, textStyle: l.textStyle }] : [],
  )
  return {
    index,
    pages: s.pages,
    frames: [
      ...s.layout.frames.map((f, i): DesignFrame => {
        const photo: Photo | undefined = s.photos[i] ?? undefined
        return { ...f, id: ids[i] ?? `frame-${String(i + 1)}`, kind: photo ? "photo" : "empty", photo }
      }),
      ...texts,
    ],
    master,
    items: master === "A" ? masterItems(index) : [],
    grid: GRID_A,
    guides: [],
  }
}

/** Pages 7–8: 05 and 06, the number `8`; the guides on 06's edges (Designer Spec rd-demo-book 4: vertical at its
 *  left, 362.6 mm; horizontal at its top, 18.9 mm). */
const spread78: DesignSpread = {
  ...(designOf(FOCUS, FOCUS_IDS) as DesignSpread),
  grid: GRID_7_8,
  guides: [
    { id: "guide-v", axis: "v", at: 362.6 / SPREAD_MM.w },
    { id: "guide-h", axis: "h", at: 18.9 / SPREAD_MM.h },
  ],
}

/** Pages 7–8 as the Arrange pages show them on this book (`layouts-shuffle` / `All layouts`, `designed-spread` /
 *  `Spread`; hand-off switch-accept C2): `Hero + grid` (`book/demo/r2.ts` `HERO_GRID`), the hero 05, the two photos
 *  under it 88 and 89, the tall 06, the empty frame, and the Title on page 8 (`TITLE_BOX`); no frame over another.
 *  A scenario that needs more than the book's two frames, a text frame or an empty frame starts here (`arranged`).
 *  The guides stand on 06's edges, one for one with the book's spread: upright at its left, 424 mm; lying at its
 *  top, 18 mm. */
const heroGrid = designOf(FOCUS, FOCUS_IDS, HERO_GRID) as DesignSpread
export const ARRANGED_7_8: DesignSpread = {
  ...heroGrid,
  frames: [...heroGrid.frames, { ...TITLE_BOX, id: "text", kind: "text", lines: TITLE_LINES, textStyle: "title" }],
  grid: GRID_7_8,
  guides: [
    { id: "guide-v", axis: "v", at: 424 / SPREAD_MM.w },
    { id: "guide-h", axis: "h", at: 18 / SPREAD_MM.h },
  ],
}

/** The tray's photograph a scenario places in a frame it adds (88 and 89 stand on `ARRANGED_7_8`). */
export const SPARE_PHOTO: string = TRAY[2] ?? "90"

/** Pages 11–12, as the book has them on master A. */
const spread1112 = designOf(5) as DesignSpread

/** The spreads Design has drawn, by their index in the book. */
export const SPREADS: Readonly<Record<number, DesignSpread>> = { [FOCUS]: spread78, 5: spread1112 }

/** A spread by its index; pages 7–8 when the book has no Design drawing of it. */
export const spreadAt = (index: number): DesignSpread => SPREADS[index] ?? spread78

/** A spread of the sample book as Design shows it (D18: a placed photo's click goes there): Design's drawing, else
 *  the book's own (`book/demo/book.ts`), its frames `frame-1`, `frame-2`… in order; pages 7–8 past the book's end. */
export function bookSpread(index: number): DesignSpread {
  return SPREADS[index] ?? designOf(index) ?? spread78
}

/** The spread a scenario starts on: pages 7–8 as Arrange shows them when it is `arranged`, else the book's. */
export const startSpread = (start: { spread: number; arranged?: boolean }): DesignSpread =>
  start.arranged === true && start.spread === FOCUS ? ARRANGED_7_8 : bookSpread(start.spread)
