import { useMemo, useState } from "react"
import { BACKGROUNDS, type GridKey, gridValue, panelStart, spreadSub, withGrid, withSame } from "../../design/demo/spreadPanel"
import type { DesignSpread } from "../../design/demo/spreads"
import { BackgroundSection } from "../../design/Inspector/BackgroundSection"
import { GridSection } from "../../design/Inspector/GridSection"
import { Inspector, InspectorHeader } from "../../design/Inspector/Inspector"
import { MasterSection } from "../../design/Inspector/MasterSection"
import type { ChangeRow } from "./changeWord"
import { gridOfMaster, type Master } from "./masters"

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
}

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
}: SpreadPanelProps) {
  // the grid's numbers: the sample's own (pages 7–8: Custom, inside 21); another master starts from its own
  const [grid, setGrid] = useState(() => panelStart(spread))
  const [background, setBackground] = useState(0)
  const [gridOf, setGridOf] = useState(master)
  if (gridOf !== master) {
    setGridOf(master)
    setGrid((g) => ({ ...g, master, source: master === null ? "custom" : "master", same: true }))
  }
  const from = master !== null && grid.source === "master"
  const masterGrid = gridOfMaster(masters.find((m) => m.letter === master))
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
          // Custom starts from the numbers shown: the master's own
          setGrid((g) =>
            src === g.source
              ? g
              : src === "custom"
                ? { ...g, source: src, own: { ...masterGrid, margins: { ...masterGrid.margins } } }
                : { ...g, source: src },
          )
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
      <BackgroundSection swatches={BACKGROUNDS} value={background} onChange={setBackground} />
    </Inspector>
  )
}
