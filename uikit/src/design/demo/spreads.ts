import { BOOK, FOCUS, type Photo, type SampleBook } from "../../book/demo/book"
import { DEFAULT_SPREAD_MM, type DesignFrame, type DesignGrid, type DesignGuide } from "../types"
import { masterItems as paperItems, TITLE_BOX, TITLE_LINES } from "../../book/demo/paper"
import { HERO_GRID } from "../../book/demo/r2"
import { TRAY } from "../../sample/thailand.data"

/* The spreads Design shows (Designer spec rd-design 2, 7 D1; Designer Spec rd-demo-book 4). Everything is a
   fraction of the spread (x, y from its top-left corner); the grid's numbers are millimetres of the 560 × 210 mm
   spread. Every spread is the sample book's (`book/demo/book.ts`): its frames, its text frames, master A's page
   numbers as the spread shows them. Pages 7–8 keep the grid on whole millimetres (18 outside, 21 inside, gutters 5)
   and the guides on 06's edges. Sample data. */

export const SPREAD_MM = DEFAULT_SPREAD_MM

/* The frame, the grid, the guide and `gridOf` live in `design/types.ts` (rd-prod-w3 KD1). */
export { type DesignFrame, type DesignGrid, type DesignGuide, gridOf } from "../types"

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
