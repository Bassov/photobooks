import { useState } from "react"
import { type Key, ToggleButton } from "react-aria-components"
import { Icon, type IconName } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tool, ToolGroup } from "../../ui/ToolGroup/ToolGroup"
import { Pager, Toolbar, ToolbarRule } from "../../ui/Toolbar/Toolbar"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { ViewToggle, ViewToggleGroup } from "../../ui/ViewToggle/ViewToggle"
import { ZoomItem } from "../../frame/ZoomItem/ZoomItem"
import "../../frame/SpreadBar/SpreadBar.css"
import "./MasterBar.css"

/** The off tool's sentence (hand-off 4.4): a master holds what repeats, photo frames come from layouts. */
export const FRAME_OFF = "Photo frames come from layouts"

export interface MasterBarProps {
  /** The master being edited ("Master A"). */
  pager: string
  onPrevious: () => void
  onNext: () => void
  isFirst: boolean
  isLast: boolean
  views: Iterable<Key>
  onViews: (on: Set<Key>) => void
  /** The off Frame tool's tooltip standing as the scenario opens (ME03, as under the pointer). */
  frameTip?: boolean
  /** The tool picked (rd-masters M11: the surface draws with Text); the bar keeps its own when not given. */
  tool?: MasterTool
  onTool?: (tool: MasterTool) => void
}

/** The tools that act on a master: Select and Text (Frame is off). */
export type MasterTool = "select" | "text"

/** A tool of the bar that cannot act here (Studio kit.js `toolOff`, kit.css `.k-bicon.has-offtip`): it keeps its
 *  place and its Tab stop, `aria-disabled`, the icon at 28 %; a press picks nothing; the plain tooltip says why,
 *  300 ms after the pointer comes in and at once with the keyboard's focus. */
function OffTool({
  id,
  icon,
  label,
  says,
  tipOpen,
}: {
  id: string
  icon: IconName
  label: string
  says: string
  tipOpen: boolean
}) {
  return (
    <TooltipTrigger defaultOpen={tipOpen}>
      <ToggleButton id={id} aria-label={label} aria-disabled="true" data-off="" className="pk-tool">
        <Icon name={icon} />
      </ToggleButton>
      <Tooltip label={says} />
    </TooltipTrigger>
  )
}

/** The Design bar of a master being edited (rd-masters Spec 3 "Tool that is off", 4.4; Studio `10b`, `10d`
 *  `K.toolOff(bar, "Frame", …)`): rd-frame's `SpreadBar` in Design, composed here from the same parts so that its
 *  Frame tool is off (`SpreadBar` keeps its tools to itself). Select and Text pick as on a spread; `F` has no handler
 *  on a master, so it does nothing and says nothing. 495 × 48, the pager first, the zoom last. */
export function MasterBar({
  pager,
  onPrevious,
  onNext,
  isFirst,
  isLast,
  views,
  onViews,
  frameTip = false,
  tool: picked,
  onTool,
}: MasterBarProps) {
  const [own, setOwn] = useState<MasterTool>("select")
  const tool = picked ?? own
  const setTool = (t: MasterTool) => {
    setOwn(t)
    onTool?.(t)
  }
  return (
    <div className="pk-spreadbar" data-mode="design">
      <Toolbar aria-label="Spread">
        <Pager
          label={<NumRange>{pager}</NumRange>}
          onPrevious={onPrevious}
          onNext={onNext}
          isFirst={isFirst}
          isLast={isLast}
        />
        <ToolbarRule />
        <ToolGroup
          aria-label="Tools"
          selectedKey={tool}
          onSelectionChange={(key) => {
            if (key === "select" || key === "text") setTool(key)
          }}
        >
          <Tool id="select" icon="select" label="Select" keys="V" />
          <OffTool id="frame" icon="frame" label="Frame" says={FRAME_OFF} tipOpen={frameTip} />
          <Tool id="text" icon="text" label="Text" keys="T" />
        </ToolGroup>
        <ToolbarRule />
        <ViewToggleGroup aria-label="View" selectedKeys={views} onSelectionChange={onViews}>
          <ViewToggle id="grid" icon="grid" label="Grid" keys="Ctrl '" />
          <ViewToggle id="guides" icon="guides" label="Guides" keys="Ctrl ;" />
          <ViewToggle id="snap" icon="magnet" label="Snap" keys="Shift S" />
          <ViewToggle id="rulers" icon="ruler" label="Rulers" keys="Shift R" />
        </ViewToggleGroup>
        <ToolbarRule />
        <ZoomItem />
      </Toolbar>
    </div>
  )
}
