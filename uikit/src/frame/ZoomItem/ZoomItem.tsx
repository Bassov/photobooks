import type { Key } from "react-aria-components"
import { Menu, MenuItem, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { ZoomButton } from "../../ui/Toolbar/Toolbar"
import { useTableCamera } from "../Table/Table"
import "./ZoomItem.css"

export interface ZoomItemProps {
  /** Starts open (scenario A14). */
  defaultOpen?: boolean
}

/** The per cent, rounded; never "Fit" (hand-off rd-frame 4.8). */
export function zoomLabel(zoom: number): string {
  return `${String(Math.round(zoom * 100))} %`
}

/** The zoom item at the end of Design's bar under the spread (Studio kit.css .k-bzoom, screens/05b): it reads the
 *  table's zoom; its menu, 196 wide, 16 px above it with the right edges in line: `Fit spread` (Ctrl 0, ticked
 *  while the view is at fit) and `100 %`. The item is `--tint-on` while the menu is open. */
export function ZoomItem({ defaultOpen }: ZoomItemProps) {
  const cam = useTableCamera()
  if (!cam) return null
  const onAction = (key: Key) => {
    if (key === "fit") cam.fitSpread()
    else if (key === "actual") cam.actualSize()
  }
  return (
    <MenuTrigger {...(defaultOpen === undefined ? {} : { defaultOpen })}>
      <ZoomButton value={zoomLabel(cam.zoom)} />
      <FloatingPopover className="pk-menu-pop" placement="top end" offset={16}>
        <Menu standing width={196} aria-label="Zoom" onAction={onAction}>
          <MenuItem id="fit" keys="Ctrl 0" checked={cam.fitted}>
            Fit spread
          </MenuItem>
          <MenuItem id="actual">100 %</MenuItem>
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
