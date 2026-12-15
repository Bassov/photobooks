import { clampGrid, type GridKey, type GridSource, gridValue, isMargin } from "../Inspector/grid"
import type { DesignGrid, DesignSpread } from "./spreads"
import type { DesignStart } from "./state"

export {
  BACKGROUNDS,
  clampGrid,
  GRID_RANGES,
  type GridKey,
  type GridSource,
  gridValue,
} from "../Inspector/grid"

/* What the inspector's Spread panel shows and does (Designer spec rd-design 3 rows MasterSection, GridSection,
   BackgroundSection; 4.7; hand-off rd-design 4.7 "Spread, at rest", "A spread with no master"; Studio `_insp.js`
   `spread`, `_design.js` `spreadSecs`, `spreadInsp`; `06`, `06c`, `38`). Pure: the demo keeps the state, these say
   what it starts from and what a choice or a typed number does. Sample data of the panel's own: the live surface's
   spreads are not read for it (wiring into rd-design's state is a later item). The pure numbers (`GridKey`,
   `GRID_RANGES`, `clampGrid`, `gridValue`, `BACKGROUNDS`) live in `design/Inspector/grid.ts` (rd-prod-w3 §3 KD5),
   re-exported here. */

/** The masters a spread can follow (the select's rows); `null` is `None`. */
export interface MasterChoice {
  id: string
  /** `A`. */
  letter: string
  /** `Default`. */
  name: string
}

/** The select's rows from the book's masters (the list the Masters place and the tag menu show), in their order. */
export const masterChoices = (list: readonly { letter: string; name: string }[]): MasterChoice[] =>
  list.map(({ letter, name }) => ({ id: letter, letter, name }))

/** What a spread changed of its master (`Changed on this spread`): the thing, then how. rd-masters M14 feeds these
 *  from its own `masters/demo/changes.ts`; the kit's sample has the two of `06`. */
export interface MasterChange {
  id: string
  what: string
  how: string
}

/** The sample masters' grids: A's (`06c`'s numbers: 6 × 4, gutters 5, margins 18) and B's (three rows under a deep
 *  top margin, 76 mm); the numbers of `masters/demo/masters.ts` `GRID_A`, `GRID_B` (that module reads this one). */
export const MASTER_GRID: Readonly<Record<string, DesignGrid>> = {
  A: { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } },
  B: { cols: 6, rows: 3, gutter: 5, rowGap: 5, margins: { top: 76, bottom: 18, inside: 18, outside: 18 } },
}

/** The book's grid, where a spread with no master starts (`38`: the same numbers as master A). */
export const BOOK_GRID: DesignGrid = {
  cols: 6,
  rows: 4,
  gutter: 5,
  rowGap: 5,
  margins: { top: 18, bottom: 18, inside: 18, outside: 18 },
}

/** The panel's state for one spread. */
export interface SpreadPanelState {
  master: string | null
  source: GridSource
  /** The spread's own numbers (shown when `Custom` or with no master). */
  own: DesignGrid
  /** `Same on all sides`: a margin typed sets all four. */
  same: boolean
  changes: readonly MasterChange[]
  /** The chosen background (index of `BACKGROUNDS`). */
  background: number
}

/** A scenario's start for the panel; what it leaves out comes from the spread. */
export interface SpreadPanelStart {
  /** `null`: the spread has no master (`38`). */
  master?: string | null
  source?: GridSource
}

/** A scenario's start with the panel's part (a `DesignStart` the Design demo reads as it is). */
export interface InspectorStart extends DesignStart {
  panel?: SpreadPanelStart
}

/** Pages 7–8 (`06`): Custom, the inside margin 21 against the master's 18, two things changed. */
const PANEL_7_8: SpreadPanelState = {
  master: "A",
  source: "custom",
  own: { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 21, outside: 18 } },
  same: false,
  changes: [
    { id: "head-l", what: "Running head, left", how: "moved" },
    { id: "number-r", what: "Page number, right", how: "hidden" },
  ],
  background: 0,
}

/** A spread that takes everything from its master (`06c`, pages 11–12). */
const atRest = (master: string): SpreadPanelState => ({
  master,
  source: "master",
  own: copyGrid(MASTER_GRID[master] ?? BOOK_GRID),
  same: true,
  changes: [],
  background: 0,
})

/** A spread with no master (`38`): its own grid from the book's numbers. */
const noMaster = (): SpreadPanelState => ({
  master: null,
  source: "custom",
  own: copyGrid(BOOK_GRID),
  same: true,
  changes: [],
  background: 0,
})

const copyGrid = (g: DesignGrid): DesignGrid => ({ ...g, margins: { ...g.margins } })

/** The panel as a scenario starts it. */
export function panelStart(spread: DesignSpread, start?: SpreadPanelStart): SpreadPanelState {
  if (start?.master === null) return noMaster()
  const base = spread.index === 3 ? { ...PANEL_7_8, own: copyGrid(PANEL_7_8.own) } : atRest(spread.master ?? "A")
  const master = start?.master ?? base.master
  return { ...base, master, source: start?.source ?? base.source }
}

/** The numbers the Grid section shows and the spread is drawn with. */
export function gridShown(s: SpreadPanelState): DesignGrid {
  return s.master !== null && s.source === "master" ? (MASTER_GRID[s.master] ?? BOOK_GRID) : s.own
}

/** Whether the fields are the master's, read, not typed (`From master`). */
export const isRead = (s: SpreadPanelState) => s.master !== null && s.source === "master"

/** The panel after a typed number (`Same on all sides` sets the four margins). */
export function withGrid(s: SpreadPanelState, k: GridKey, v: number): SpreadPanelState {
  const n = clampGrid(k, v)
  const g = s.own
  if (!isMargin(k)) return { ...s, own: { ...g, [k]: n } }
  const margins = s.same ? { top: n, bottom: n, inside: n, outside: n } : { ...g.margins, [k]: n }
  return { ...s, own: { ...g, margins } }
}

/** `From master` or `Custom`: Custom copies the master's numbers and opens the fields. */
export function withSource(s: SpreadPanelState, source: GridSource): SpreadPanelState {
  if (source === s.source) return s
  if (source === "custom") return { ...s, source, own: copyGrid(gridShown(s)) }
  return { ...s, source }
}

/** `Same on all sides` on: the four margins take the top one. */
export function withSame(s: SpreadPanelState, same: boolean): SpreadPanelState {
  if (!same) return { ...s, same }
  const t = s.own.margins.top
  return { ...s, same, own: { ...s.own, margins: { top: t, bottom: t, inside: t, outside: t } } }
}

/** Another master, or `None`: the spread follows the new master from rest; with none its grid is its own from the
 *  book's numbers. */
export function withMaster(s: SpreadPanelState, master: string | null): SpreadPanelState {
  if (master === s.master) return s
  const next = master === null ? noMaster() : atRest(master)
  return { ...next, background: s.background }
}

/** A number the spread has of its own against its master's (the dot beside the word, `Differs from master A`). */
export function differs(s: SpreadPanelState, k: GridKey): boolean {
  if (s.master === null || isRead(s)) return false
  const m = MASTER_GRID[s.master]
  return m !== undefined && gridValue(m, k) !== gridValue(s.own, k)
}

/** The master's word in the select: `A` and its name with an em space (`A Default`). */
export const masterWord = (m: MasterChoice) => `${m.letter} ${m.name}`

/** The header's second line: the pages and the empty frames (`Pages 7–8, 1 empty frame`). */
export function spreadSub(spread: DesignSpread): string {
  const empty = spread.frames.filter((f) => f.kind === "empty").length
  const pages = `Pages ${spread.pages}`
  if (empty === 0) return pages
  return `${pages}, ${String(empty)} empty frame${empty === 1 ? "" : "s"}`
}
