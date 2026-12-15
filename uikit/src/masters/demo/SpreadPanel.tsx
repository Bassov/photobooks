import { useMemo } from "react"
import {
  BACKGROUNDS,
  BOOK_GRID,
  type GridKey,
  gridValue,
  type SpreadPanelState,
  spreadSub,
  withGrid,
  withSame,
} from "../../design/demo/spreadPanel"
import type { DesignGrid, DesignSpread } from "../../design/demo/spreads"
import { BackgroundSection } from "../../design/Inspector/BackgroundSection"
import { GridSection } from "../../design/Inspector/GridSection"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { MasterSection } from "../../design/Inspector/MasterSection"
import type { ChangeRow } from "../changeWord"
import { gridOfMaster, type Master, sameOn } from "./masters"

/* The Spread panel of pages 7–8 with nothing selected, read from rd-masters' own changes (M14; Spec 4.5, hand-off
   rd-masters 4.5 "The list", `06`, `49`): rd-design's `MasterSection` with this spread's master, the book's masters
   in its select and its rows of `Changed on this spread`; Grid and Background as rd-design's Spread panel has them
   (composed again from rd-design's exports, which it does not change: its demo keeps its panel to itself). The grid
   `From master` reads the master's own numbers (rd-masters' `masters.ts`). Kit only. */

const GRID_KEYS: readonly GridKey[] = ["cols", "rows", "gutter", "rowGap", "top", "bottom", "inside", "outside"]

export interface SpreadPanelProps {
  spread: DesignSpread
  /** The book's masters as they stand (a master renamed on its page reads so here: M238). */
  masters: readonly Master[]
  /** The spread's master, `null` for `None`. */
  master: string | null
  onMaster: (master: string | null) => void
  rows: readonly ChangeRow[]
  onReset: (id: string) => void
  onResetAll: () => void
  /** `Edit master`: the spread's master opens (M236). */
  onEdit: () => void
  /** The row drawn under the pointer as the scenario opens. */
  under?: string
  /** The row under the pointer or with focus: its item's line on the page. */
  onShow: (id: string | null) => void
  /** The spread's grid and background: the demo's spread state holds them, so the panel taken away and back, and a
   *  master change's `Undo`, give them back as they were (M257; hand-off rd-design 4.7, Spec 4.2 `Undo`). */
  panel: SpreadPanelState
  onPanel: (next: (g: SpreadPanelState) => SpreadPanelState) => void
}

const copyGrid = (g: DesignGrid): DesignGrid => ({ ...g, margins: { ...g.margins } })

/** Another master: the grid reads `From master`. `None`: the spread's own grid starts from the book's numbers with
 *  `Same on all sides` on, as rd-design's spread with no master does (hand-off rd-design 4.7, `38`); numbers the
 *  spread had given up do not come back (M258). The background stays with the spread. */
export const panelOnMaster = (g: SpreadPanelState, master: string | null): SpreadPanelState =>
  master === null
    ? { ...g, master, source: "custom", own: copyGrid(BOOK_GRID), same: true }
    : { ...g, master, source: "master", same: true }

/** `Custom` on a master: that master's numbers and its `Same on all sides` (M258; Designer decision p11). */
export const customOf = (g: SpreadPanelState, m: Master | undefined): SpreadPanelState => ({
  ...g,
  source: "custom",
  own: copyGrid(gridOfMaster(m)),
  same: sameOn(m),
})

export function SpreadPanel({
  spread,
  masters,
  master,
  onMaster,
  rows,
  onReset,
  onResetAll,
  onEdit,
  under,
  onShow,
  panel: grid,
  onPanel: setGrid,
}: SpreadPanelProps) {
  const background = grid.background
  const from = master !== null && grid.source === "master"
  const masterNow = masters.find((m) => m.letter === master)
  const masterGrid = gridOfMaster(masterNow)
  const choices = useMemo(() => masters.map((m) => ({ id: m.letter, letter: m.letter, name: m.name })), [masters])
  const shown = from ? masterGrid : grid.own
  const values = Object.fromEntries(GRID_KEYS.map((k) => [k, gridValue(shown, k)])) as Record<GridKey, number>
  return (
    <Inspector header={<InspectorHeader icon="spread" title="Spread" sub={spreadSub(spread)} />}>
      <MasterSection
        masters={choices}
        master={master}
        onMaster={onMaster}
        changes={rows}
        onReset={onReset}
        onResetAll={onResetAll}
        onEdit={onEdit}
        under={under}
        onShow={onShow}
      />
      <GridSection
        master={master}
        source={grid.source}
        onSource={(src) => {
          // Custom starts from the numbers shown and the switch they go with: the master's own
          setGrid((g) => (src === g.source ? g : src === "custom" ? customOf(g, masterNow) : { ...g, source: src }))
        }}
        values={values}
        onValue={(k, v) => {
          setGrid((g) => withGrid(g, k, v))
        }}
        differs={(k) => master !== null && !from && gridValue(masterGrid, k) !== gridValue(grid.own, k)}
        same={grid.same}
        onSame={(on) => {
          setGrid((g) => withSame(g, on))
        }}
      />
      <BackgroundSection swatches={BACKGROUNDS} value={background}
        onChange={(b) => {
          setGrid((g) => ({ ...g, background: b }))
        }}
      />
    </Inspector>
  )
}
