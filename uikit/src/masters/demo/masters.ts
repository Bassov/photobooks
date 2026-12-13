import { BOOK } from "../../book/demo/book"
import { type DesignFrame, type DesignGrid, SPREAD_MM } from "../../design/demo/spreads"
import { clampGrid, type GridKey } from "../../design/demo/spreadPanel"
import { partChar } from "../../design/demo/typing"

/* The sample book's masters (Studio kit.js `MASTERS`, `MASTER_OF`; hand-off rd-masters 4.1, 4.2, 4.4; Designer
   Spec rd-demo-book 4): the default A on 53 spreads, B on pages 1–2, none on 109–110. Kit only: the product keeps
   its own. */

/** A master of the book: its letter (its place in the row, never typed), its name and what its panel sets (rd-masters
 *  M9): its grid, `Same on all sides` and the page-number switch. A master made in the row has none of its own yet
 *  and takes A's (`gridOfMaster`, `numbersOn`). */
export interface Master {
  letter: string
  name: string
  grid?: DesignGrid
  /** `Same on all sides`: a margin typed sets all four. */
  same?: boolean
  /** `Show on this master`: the page numbers' `#` chips on the master and the numbers of its spreads. */
  numbers?: boolean
  /** Its texts, text frames of its own spread (rd-masters M11), as typed, moved and drawn there; its letter's sample
   *  texts when not set (`textsOf`). */
  texts?: readonly DesignFrame[]
}

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
/** Where B's `Chapter title` stands (Studio kit.js `masterEl`: its baseline on the deep top margin, 0.36 of the
 *  page). */
export const TITLE_TOP = 0.36 - 0.035
/** A running head's box: as wide as the page's type area (the page less its inside and outside margins, 244 mm of
 *  the 280; Studio switch-accept hand-off C4, replacing `10e`'s 79.6 mm text box that cut `THAILAND, SUMMER 20`), so
 *  a longer title shows whole and a short one sits at the outer edge as `10` draws it; 16.23 of the 396 spread high
 *  (8.6 mm; addendum rd-masters-1 5 ME08), its middle on the top margin's `yT` (kit.js `masterEl`). */
const HEAD_W = (SPREAD_MM.w / 2 - 18 - 18) / SPREAD_MM.w
const HEAD_H = 16.23 / 396
const HEAD_Y = MY * 0.52 - HEAD_H / 2
/** B's title in the title's type: its 4.4cqw line's foot on `TITLE_TOP`, the box a quarter line deeper so the
 *  italic's descenders are not text left out; wide enough for a chapter's name. */
const TITLE_H = (0.044 * SPREAD_MM.w) / SPREAD_MM.h

/** A running head as a master text (Studio kit.js `masterEl`, `10c`): the book's title as a live part, in the
 *  running head's type (the panel's `Caption`, `_masters.js` `headText`); the right one set right. The sample's
 *  master A has none (Designer Spec rd-demo-book 4); a scenario that starts with a running head adds these. */
export const RUNNING_HEADS: readonly DesignFrame[] = [
  { id: "head-l", kind: "text", textStyle: "caption", lines: [partChar("Title")], x: MX, y: HEAD_Y, w: HEAD_W, h: HEAD_H },
  {
    id: "head-r",
    kind: "text",
    textStyle: "caption",
    align: "right",
    lines: [partChar("Title")],
    x: 1 - MX - HEAD_W,
    y: HEAD_Y,
    w: HEAD_W,
    h: HEAD_H,
  },
]

/** The sample masters' texts: A has none; B's `Chapter title` in the title's type. */
const SAMPLE_TEXTS: Readonly<Record<string, readonly DesignFrame[]>> = {
  A: [],
  B: [
    {
      id: "title",
      kind: "text",
      textStyle: "title",
      lines: ["Chapter title"],
      x: MX,
      y: TITLE_TOP - TITLE_H,
      w: 0.25,
      h: TITLE_H * 1.25,
    },
  ],
}

/** A master's texts as they stand: its own, else its letter's sample (none for a master made in the row). */
export const textsOf = (m: Master | undefined): readonly DesignFrame[] =>
  m?.texts ?? (m ? (SAMPLE_TEXTS[m.letter] ?? []) : [])

/** Master A's grid (Studio `_insp.js` `master`, `10`): 6 × 4 a page, 18 mm on every side, 5 mm gutters. */
export const GRID_A: DesignGrid = {
  cols: 6,
  rows: 4,
  gutter: 5,
  rowGap: 5,
  margins: { top: 18, bottom: 18, inside: 18, outside: 18 },
}
/** Master B's (hand-off 4.4, `10b`): three rows under a deep top margin, 76 mm. */
export const GRID_B: DesignGrid = { ...GRID_A, rows: 3, margins: { ...GRID_A.margins, top: 76 } }

export const MASTERS: readonly Master[] = [
  { letter: "A", name: "Default", grid: GRID_A, same: true, numbers: true },
  { letter: "B", name: "Chapter opener", grid: GRID_B, same: false, numbers: false },
]

/** The master new spreads take (the tick of `Default for new spreads`). */
export const DEFAULT_MASTER = "A"

/** Which master each spread of the sample book takes, by index; null for none (`None`). */
export const MASTER_OF: readonly (string | null)[] = BOOK.spreads.map((_, i) =>
  i === 0 ? "B" : i === BOOK.spreads.length - 1 ? null : DEFAULT_MASTER,
)

/** The pages a master's live part `Spread` reads on its own page (Spec 4.4): those of the first spread that takes
 *  it (`of`: each spread's master), `1–2` for a master no spread uses yet. */
export function pagesOfMaster(of: readonly (string | null)[], letter: string): string {
  const first = of.indexOf(letter)
  return (first < 0 ? undefined : BOOK.spreads[first]?.pages) ?? "1–2"
}

/** The master of a letter, or undefined. */
export const masterOf = (letter: string | null) => MASTERS.find((m) => m.letter === letter)

/** A master's grid; A's for a master with none of its own. */
export const gridOfMaster = (m: Master | undefined): DesignGrid => m?.grid ?? GRID_A
/** Whether a master shows its page numbers; on for a master with no switch of its own. */
export const numbersOn = (m: Master | undefined): boolean => m?.numbers ?? true
/** Whether a master's margins go together; on for a master with no switch of its own. */
export const sameOn = (m: Master | undefined): boolean => m?.same ?? true

const MARGINS: readonly GridKey[] = ["top", "bottom", "inside", "outside"]

/** A master after a typed grid number (rd-design's ranges): with `Same on all sides` a margin sets the four. */
export function withMasterGrid(m: Master, key: GridKey, value: number): Master {
  const g = gridOfMaster(m)
  const n = clampGrid(key, value)
  if (!MARGINS.includes(key)) return { ...m, grid: { ...g, [key]: n } }
  const margins = sameOn(m) ? { top: n, bottom: n, inside: n, outside: n } : { ...g.margins, [key]: n }
  return { ...m, grid: { ...g, margins } }
}

/** `Same on all sides` turned on: the four margins take the top one. */
export function withMasterSame(m: Master, same: boolean): Master {
  const g = gridOfMaster(m)
  if (!same) return { ...m, grid: g, same }
  const t = g.margins.top
  return { ...m, same, grid: { ...g, margins: { top: t, bottom: t, inside: t, outside: t } } }
}
