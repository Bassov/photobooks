import type { ReactNode } from "react"
import type { Key } from "react-aria-components"
import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tool, ToolGroup } from "../../ui/ToolGroup/ToolGroup"
import { LayoutPicker, LayoutThumb, Pager, Toolbar, ToolbarRule, ZoomButton } from "../../ui/Toolbar/Toolbar"
import { ViewToggle, ViewToggleGroup } from "../../ui/ViewToggle/ViewToggle"
import type { FrameMode } from "../types"
import { LAYOUTS } from "./layouts"
import "./SpreadBar.css"

export interface SpreadBarProps {
  mode: FrameMode
  /** Where the spread is ("7–8 / 26"), or the master being edited ("Master A"). */
  pager: string
  /** The pager's arrows (rd-masters M8: through the masters); off at the first and the last. */
  onPrevious?: () => void
  onNext?: () => void
  isFirst?: boolean
  isLast?: boolean
  /** Design's last item: the zoom item (R7). Without it, the foundation's zoom button at 86 %. */
  zoom?: ReactNode
  /** Design's view switches that are on (`grid`, `guides`, `snap`, `rulers`); default the first three. */
  views?: Iterable<Key>
  onViews?: (on: Set<Key>) => void
  /** Arrange's layouts, live (rd-book B10): the thumbs of the layouts that suit the spread, in their picker.
   *  Without it, the foundation's three sample layouts. `null`: no layout suits (a spread with no photo frame,
   *  Studio `68`, `69`): no picker and no rule after it, `Shuffle` straight to `All layouts`. */
  layouts?: ReactNode
  /** Arrange's Shuffle: the next layout that suits. */
  onShuffle?: () => void
  /** Only one layout suits: Shuffle is off (`--ink-3`, `aria-disabled`), still in the Tab order. */
  shuffleOff?: boolean
  /** Arrange's `All layouts`: opens and closes the Layouts sheet; pressed (`aria-pressed`) while it is open. */
  onAllLayouts?: () => void
  allLayoutsOn?: boolean
}

const DEFAULT_VIEWS = ["grid", "guides", "snap"]

/** The one bar under the spread (Studio kit.js `underBar`, `arrangeGroups`, `fineGroups`): the pager first,
 *  then what the mode needs. Bottom centre of the table, 16 px above its lower edge. Design ends with the zoom. */
export function SpreadBar({
  mode,
  pager,
  onPrevious,
  onNext,
  isFirst,
  isLast,
  zoom,
  views,
  onViews,
  layouts,
  onShuffle,
  shuffleOff,
  onAllLayouts,
  allLayoutsOn,
}: SpreadBarProps) {
  return (
    <div className="pk-spreadbar" data-mode={mode}>
      <Toolbar aria-label="Spread">
        <Pager
          label={<NumRange>{pager}</NumRange>}
          {...(onPrevious === undefined ? {} : { onPrevious })}
          {...(onNext === undefined ? {} : { onNext })}
          {...(isFirst === undefined ? {} : { isFirst })}
          {...(isLast === undefined ? {} : { isLast })}
        />
        <ToolbarRule />
        {mode === "arrange" ? (
          <>
            <Button
              form="bar"
              className="pk-shuffle"
              {...(shuffleOff ? { "aria-disabled": "true" as const } : {})}
              {...(shuffleOff || onShuffle === undefined ? {} : { onPress: onShuffle })}
            >
              <Icon name="shuffle" />
              <span>Shuffle</span>
            </Button>
            <ToolbarRule />
            {layouts === null ? null : (
              <>
                {layouts ?? (
                  <LayoutPicker aria-label="Layouts for this spread" defaultSelectedKey={LAYOUTS[0].id}>
                    {LAYOUTS.map((l) => (
                      <LayoutThumb key={l.id} id={l.id} label={l.label} slots={l.slots} />
                    ))}
                  </LayoutPicker>
                )}
                <ToolbarRule />
              </>
            )}
            <Button
              form="bar"
              {...(onAllLayouts ? { onPress: onAllLayouts, "aria-pressed": allLayoutsOn ?? false } : {})}
            >
              All layouts
            </Button>
          </>
        ) : (
          <>
            <ToolGroup aria-label="Tools" defaultSelectedKey="select">
              <Tool id="select" icon="select" label="Select" keys="V" />
              <Tool id="frame" icon="frame" label="Frame" keys="F" />
              <Tool id="text" icon="text" label="Text" keys="T" />
            </ToolGroup>
            <ToolbarRule />
            <ViewToggleGroup
              aria-label="View"
              {...(views === undefined ? { defaultSelectedKeys: DEFAULT_VIEWS } : { selectedKeys: views })}
              {...(onViews === undefined ? {} : { onSelectionChange: onViews })}
            >
              <ViewToggle id="grid" icon="grid" label="Grid" keys="Ctrl '" />
              <ViewToggle id="guides" icon="guides" label="Guides" keys="Ctrl ;" />
              <ViewToggle id="snap" icon="magnet" label="Snap" keys="Shift S" />
              <ViewToggle id="rulers" icon="ruler" label="Rulers" keys="Shift R" />
            </ViewToggleGroup>
            <ToolbarRule />
            {zoom ?? <ZoomButton value="86 %" />}
          </>
        )}
      </Toolbar>
    </div>
  )
}
