import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Tool, ToolGroup } from "../../ui/ToolGroup/ToolGroup"
import { LayoutPicker, LayoutThumb, Pager, Toolbar, ToolbarRule, ZoomButton } from "../../ui/Toolbar/Toolbar"
import { ViewToggle, ViewToggleGroup } from "../../ui/ViewToggle/ViewToggle"
import type { FrameMode } from "../demo/state"
import { LAYOUTS } from "./layouts"
import "./SpreadBar.css"

export interface SpreadBarProps {
  mode: FrameMode
  /** Where the spread is ("7–8 / 26"). */
  pager: string
}

/** The one bar under the spread (Studio kit.js `underBar`, `arrangeGroups`, `fineGroups`): the pager first,
 *  then what the mode needs. Bottom centre of the table, 16 px above its lower edge. The zoom item and its
 *  menu come with R7; until then Design ends with the foundation's zoom button. */
export function SpreadBar({ mode, pager }: SpreadBarProps) {
  return (
    <div className="pk-spreadbar" data-mode={mode}>
      <Toolbar aria-label="Spread">
        <Pager label={pager} />
        <ToolbarRule />
        {mode === "arrange" ? (
          <>
            <Button form="bar">
              <Icon name="shuffle" />
              <span>Shuffle</span>
            </Button>
            <ToolbarRule />
            <LayoutPicker aria-label="Layouts for this spread" defaultSelectedKey={LAYOUTS[0].id}>
              {LAYOUTS.map((l) => (
                <LayoutThumb key={l.id} id={l.id} label={l.label} slots={l.slots} />
              ))}
            </LayoutPicker>
            <ToolbarRule />
            <Button form="bar">All layouts</Button>
          </>
        ) : (
          <>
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
          </>
        )}
      </Toolbar>
    </div>
  )
}
