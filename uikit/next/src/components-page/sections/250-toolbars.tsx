import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tool, ToolGroup } from "../../ui/ToolGroup/ToolGroup"
import { LayoutPicker, LayoutThumb, Pager, Toolbar, ToolbarRule, ZoomButton, type LayoutSlot } from "../../ui/Toolbar/Toolbar"
import { ViewToggle, ViewToggleGroup } from "../../ui/ViewToggle/ViewToggle"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "toolbars",
  title: "Toolbars",
  group: "Actions",
  row: "Toolbars",
  span: 12,
  note: "One bar under the spread: the pager first, then what the mode needs",
}

/* Pages 7–8 as the Studio draws them (kit.js G, GRID, F): a 560 × 210 mm spread, 6 × 4 cells a page inside
   18 mm outer, 21 mm inner margins, 5 mm gutters. Sample data for the drawings. */
const G = { mx: 18 / 560, mi: 21 / 560, my: 18 / 210, gx: 5 / 560, gy: 5 / 210 }
const colW = (0.5 - G.mx - G.mi - 5 * G.gx) / 6
const rowH = (1 - 2 * G.my - 3 * G.gy) / 4
const colX = (side: 0 | 1, k: number) => (side ? 0.5 + G.mi : G.mx) + k * (colW + G.gx)
const rowY = (r: number) => G.my + r * (rowH + G.gy)
const spanW = (n: number) => n * colW + (n - 1) * G.gx
const spanH = (n: number) => n * rowH + (n - 1) * G.gy
const slot = (side: 0 | 1, col: number, r: number, cols: number, rows: number): LayoutSlot => ({
  x: colX(side, col),
  y: rowY(r),
  w: spanW(cols),
  h: spanH(rows),
})

const LAYOUTS: readonly { id: string; label: string; slots: readonly LayoutSlot[] }[] = [
  {
    id: "hero-grid",
    label: "Hero + grid",
    slots: [slot(0, 2, 0, 4, 2), slot(0, 2, 2, 2, 2), slot(0, 4, 2, 2, 2), slot(1, 3, 0, 3, 4), slot(1, 0, 2, 2, 2)],
  },
  { id: "two-large", label: "Two large", slots: [slot(0, 0, 0, 6, 4), slot(1, 0, 0, 6, 4)] },
  {
    id: "four-bands",
    label: "Four bands",
    slots: [slot(0, 0, 0, 6, 2), slot(0, 0, 2, 6, 2), slot(1, 0, 0, 6, 2), slot(1, 0, 2, 6, 2)],
  },
]

/** The pager's label as the frame sets it (`frame/SpreadBar`): its digit dash is the wide one. */
const PAGER = <NumRange>7–8 / 26</NumRange>

export default function Toolbars() {
  return (
    <Line>
      <Cell label="Arrange">
        <Toolbar aria-label="Spread, Arrange">
          <Pager label={PAGER} />
          <ToolbarRule />
          <Button form="bar">
            <Icon name="shuffle" />
            <span>Shuffle</span>
          </Button>
          <ToolbarRule />
          <LayoutPicker aria-label="Layouts for this spread" defaultSelectedKey="hero-grid">
            {LAYOUTS.map((l) => (
              <LayoutThumb key={l.id} id={l.id} label={l.label} slots={l.slots} />
            ))}
          </LayoutPicker>
          <ToolbarRule />
          <Button form="bar">All layouts</Button>
        </Toolbar>
      </Cell>
      <Cell label="Design">
        <Toolbar aria-label="Spread, Design">
          <Pager label={PAGER} />
          <ToolbarRule />
          <ToolGroup aria-label="Tools" defaultSelectedKey="select">
            <Tool id="select" icon="select" label="Select" keys="V" />
            <Tool id="frame" icon="frame" label="Frame" keys="F" />
            <Tool id="text" icon="text" label="Text" keys="T" />
          </ToolGroup>
          <ToolbarRule />
          <ViewToggleGroup aria-label="View" defaultSelectedKeys={["grid", "guides", "snap"]}>
            <ViewToggle id="grid" icon="grid" label="Grid" keys="Ctrl '" />
            <ViewToggle id="guides" icon="guides" label="Guides" keys="Ctrl ;" />
            <ViewToggle id="snap" icon="magnet" label="Snap" keys="Shift S" />
            <ViewToggle id="rulers" icon="ruler" label="Rulers" keys="Shift R" />
          </ViewToggleGroup>
          <ToolbarRule />
          <ZoomButton value="86 %" />
        </Toolbar>
      </Cell>
    </Line>
  )
}
