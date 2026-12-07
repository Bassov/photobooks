import { useEffect, useRef, useState } from "react"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import type { Master } from "../demo/masters"
import { MasterTagButton, type MasterTagButtonProps } from "../MasterTagButton/MasterTagButton"

/** The menu stands 6 px under the tag, right edges together (Studio `09`: tag 1116, 676; menu 928, 700, 208 wide). */
const UNDER = 6
const WIDTH = 208
const NONE = "none"
const EDIT = "edit"

export interface TagMenuProps extends Omit<MasterTagButtonProps, "ref"> {
  /** The book's masters, in their order. */
  masters: readonly Master[]
  /** The menu is open as a scenario opens (TG03, TG04). */
  menuOpen?: boolean
  /** The menu closed (a scenario's open menu is then spent). */
  onMenuClose?: () => void
  /** A master chosen, or `null` for `None`. */
  onPick: (letter: string | null) => void
  /** `Edit master A`. */
  onEdit?: (letter: string) => void
}

/** A spread's tag and its menu (rd-masters Spec 3 `TagMenu`, 4.2; Studio `09`, `47`): 208 wide; rows `A Default`,
 *  `B Chapter opener`, `None`, the tick on the spread's; a rule and `Edit master A` (135 tall); on a spread with no
 *  master the tick on `None` and no rule, no last row (96). In Design, Tab from the focused spread goes to its tag
 *  and Shift Tab back to the spread (Spec 4.2); Esc closes the menu and focus is back on the tag (React Aria). */
export function TagMenu({ masters, menuOpen = false, onMenuClose, onPick, onEdit, ...tag }: TagMenuProps) {
  const [open, setOpen] = useState(menuOpen)
  const ref = useRef<HTMLButtonElement>(null)
  const on = tag.master?.letter ?? null

  useEffect(() => {
    const el = ref.current
    const cell = el?.closest<HTMLElement>(".pk-fp-cell")
    if (!el || !cell) return
    const toTag = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.target !== cell) return
      e.preventDefault()
      el.focus()
    }
    const toSpread = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      cell.focus()
    }
    cell.addEventListener("keydown", toTag)
    el.addEventListener("keydown", toSpread)
    return () => {
      cell.removeEventListener("keydown", toTag)
      el.removeEventListener("keydown", toSpread)
    }
  }, [])

  return (
    <MenuTrigger
      isOpen={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) onMenuClose?.()
      }}
    >
      <MasterTagButton {...tag} ref={ref} />
      <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
        {/* named by its tag (React Aria) */}
        <Menu
          standing
          width={WIDTH}
          onAction={(key) => {
            if (key === EDIT) {
              if (on) onEdit?.(on)
            } else {
              const next = key === NONE ? null : String(key)
              if (next !== on) onPick(next)
            }
          }}
        >
          {masters.map((m) => (
            <MenuItem key={m.letter} id={m.letter} textValue={`${m.letter} ${m.name}`} checked={m.letter === on}>
              {`${m.letter} ${m.name}`}
            </MenuItem>
          ))}
          <MenuItem id={NONE} checked={on === null}>
            None
          </MenuItem>
          {on ? <MenuRule /> : null}
          {on ? <MenuItem id={EDIT}>{`Edit master ${on}`}</MenuItem> : null}
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
