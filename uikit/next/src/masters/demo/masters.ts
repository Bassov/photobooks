import { BOOK } from "../../book/demo/book"
import type { DesignGrid } from "../../design/demo/spreads"
import { clampGrid, type GridKey } from "../../design/demo/spreadPanel"

/* The sample book's masters (Studio kit.js `MASTERS`, `MASTER_OF`; hand-off rd-masters 4.1, 4.2, 4.4): the default A on
   eleven spreads, B on the first, none on pages 15–16. Kit only: the product keeps its own. */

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
}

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
export const MASTER_OF: readonly (string | null)[] = BOOK.spreads.map((s) =>
  s.pages === "1–2" ? "B" : s.pages === "15–16" ? null : DEFAULT_MASTER,
)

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
