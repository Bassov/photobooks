import { useState } from "react"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { useMenuHost } from "../../ui/Menu/menuHost"
import { FloatingPopover } from "../../ui/Popover/Popover"

/** The menu stands 6 px under the "…", right edges together (Studio kit.js `flatplan`'s `hoverMenu`). */
const UNDER = 6

export interface SpreadMenuProps {
  /** `Pages 23–24`: the button's name begins with it. */
  name: string
  /** The menu is open as a scenario opens (WB03). */
  menuOpen?: boolean
  /** The menu closed (a scenario's open menu is then spent). */
  onMenuClose?: () => void
  onAdd: () => void
  onDuplicate: () => void
  onDelete: () => void
}

/** A spread's "…" in its label row and its menu (Designer spec rd-book 3 `SpreadMenu`, Studio `02`): 188 wide,
 *  `Add spread after`, `Duplicate`, a rule, `Delete`. The button is 24 × 22 (FlatplanCell.css), `--tint-on` while
 *  the menu is open. */
export function SpreadMenu({ name, menuOpen = false, onMenuClose, onAdd, onDuplicate, onDelete }: SpreadMenuProps) {
  const [open, setOpen] = useState(menuOpen)
  useMenuHost(open)
  return (
    <MenuTrigger
      isOpen={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) onMenuClose?.()
      }}
    >
      {/* out of the Tab order: the cell is the book's one Tab stop, Shift F10 on it opens this menu (rd-book B4) */}
      <IconButton
        icon="more"
        size={28}
        label={`${name}: Add spread after, Duplicate, Delete`}
        excludeFromTabOrder
      />
      <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
        {/* named by its button (React Aria) */}
        <Menu
          standing
          width={188}
          onAction={(key) => {
            if (key === "add") onAdd()
            else if (key === "duplicate") onDuplicate()
            else if (key === "delete") onDelete()
          }}
        >
          <MenuItem id="add">Add spread after</MenuItem>
          <MenuItem id="duplicate">Duplicate</MenuItem>
          <MenuRule />
          <MenuItem id="delete">Delete</MenuItem>
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
