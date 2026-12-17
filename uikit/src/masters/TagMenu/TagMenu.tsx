import { useEffect, useRef, useState } from "react"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { useMenuHost } from "../../ui/Menu/menuHost"
import { FloatingPopover } from "../../ui/Popover/Popover"
import type { Master } from "../types"
import { MasterTagButton, type MasterTagButtonProps } from "../MasterTagButton/MasterTagButton"
import "./TagMenu.css"

/** The menu stands 6 px under the tag, right edges together (Studio `09`: tag 1116, 676; menu 928, 700, 208 wide). */
const UNDER = 6
const WIDTH = 208
const NONE = "none"
const EDIT = "edit"
/** The letter and the master's name stand an em space apart (Studio `tagMenuItems`). */
const EM = " "

/** A master's row (or `None`): the word, and on the spread's the `✓` glyph at the right end (Studio `09`: mono 11.5,
 *  --ink-2), composed here since the shared row's tick is the 13 px icon. Named by its word with a plain space. */
function TagRow({ id, word, on }: { id: string; word: string; on: boolean }) {
  const name = word.replace(EM, " ")
  return (
    <MenuItem id={id} textValue={name} aria-label={name}>
      <span className="pk-tag-word">{word}</span>
      {on ? (
        <span className="pk-tag-tick" data-checked="" aria-hidden="true">
          ✓
        </span>
      ) : null}
    </MenuItem>
  )
}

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
  // a scenario may open it a few frames in (TG04: once its spread is scrolled into view)
  const [askedOpen, setAskedOpen] = useState(menuOpen)
  if (menuOpen !== askedOpen) {
    setAskedOpen(menuOpen)
    if (menuOpen) setOpen(true)
  }
  useMenuHost(open)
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
      <FloatingPopover className="pk-menu-pop pk-tag-menu" placement="bottom end" offset={UNDER}>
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
            <TagRow key={m.letter} id={m.letter} word={`${m.letter}${EM}${m.name}`} on={m.letter === on} />
          ))}
          <TagRow id={NONE} word="None" on={on === null} />
          {on ? <MenuRule /> : null}
          {on ? <MenuItem id={EDIT}>{`Edit master ${on}`}</MenuItem> : null}
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
