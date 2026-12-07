import { useRef } from "react"
import { createPortal } from "react-dom"
import { Menu, MenuItem } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import "./ItemMenu.css"

/** The menu's width: the frame menu's (Studio `_masters.js` `MENU_W`). */
export const ITEM_MENU_W = 214

/** A row of a master's item's menu. */
export type ItemMenuCommand = "override" | "hide"

/** Studio `_masters.js` `ITEM_MENU`: SPEC's words. */
const ROWS: readonly { id: ItemMenuCommand; label: string }[] = [
  { id: "override", label: "Override on this spread" },
  { id: "hide", label: "Hide on this spread" },
]

export interface ItemMenuProps {
  /** The point of the window (client px) its top left corner meets: the pointer. */
  at: { x: number; y: number }
  /** A row was chosen; the menu closes after it. */
  onAction: (command: ItemMenuCommand) => void
  /** Esc, a press outside it, or a row chosen. */
  onClose: () => void
}

/** The menu of a master's item on a spread (rd-masters Spec 3 `ItemMenu`, kind master; hand-off 4.5, `06d`): the
 *  frame menu's look and place (rd-design `FrameMenu`, its pattern copied): F8's `Menu`, 214 wide, at the pointer
 *  and kept inside the window; two rows, 68 tall. A changed item's menu is M13's. */
export function ItemMenu({ at, onAction, onClose }: ItemMenuProps) {
  const point = useRef<HTMLDivElement>(null)
  return (
    <>
      {createPortal(
        <div ref={point} className="pk-item-menu-at" aria-hidden style={{ left: at.x, top: at.y }} />,
        document.body,
      )}
      <FloatingPopover
        className="pk-menu-pop"
        triggerRef={point}
        isOpen
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        placement="bottom start"
        offset={0}
      >
        <Menu
          standing
          width={ITEM_MENU_W}
          aria-label="Master item"
          autoFocus="first"
          data-item-menu="master"
          onAction={(key) => {
            onAction(key as ItemMenuCommand)
          }}
          onClose={onClose}
        >
          {ROWS.map((r) => (
            <MenuItem key={r.id} id={r.id}>
              {r.label}
            </MenuItem>
          ))}
        </Menu>
      </FloatingPopover>
    </>
  )
}
