import { type ReactNode, useEffect, useRef, useState } from "react"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import "./TemplateCell.css"

/** The menu stands 6 px under the "…", right edges together (hand-off 4.6): the "…" ends at 253.75 and React Aria
 *  rounds the menu's top down, so 6.25 puts it at 260 as `04b` measures. */
const UNDER = 6.25

export interface TemplateCellProps {
  /** The template's tile (the sheet's toggle, as a built-in layout's). */
  tile: ReactNode
  name: string
  /** The name is a field, open for typing, all of it selected. */
  naming: boolean
  /** The menu is open as a scenario opens. */
  menuOpen?: boolean
  /** The menu closed (a scenario's open menu is then spent). */
  onMenuClose?: () => void
  onRenameStart: () => void
  /** The field goes: the name typed, or `null` when Esc put the old one back. */
  onRename: (name: string | null) => void
  onDuplicate: () => void
  onDelete: () => void
}

/** The name in its line, as a field (Designer spec rd-book 4.6): 22 tall, the text selected; Enter or leaving
 *  keeps, Esc and an empty name put the old one back. */
function NameField({ name, onDone }: { name: string; onDone: (name: string | null, byKey: boolean) => void }) {
  const done = useRef(false)
  const finish = (value: string | null, byKey: boolean) => {
    if (done.current) return
    done.current = true
    onDone(value !== null && value.trim() === "" ? null : value, byKey)
  }
  const placed = useRef(false)
  return (
    <input
      className="pk-tcell-fld"
      aria-label="Template name"
      defaultValue={name}
      autoFocus
      spellCheck={false}
      autoComplete="off"
      onFocus={(e) => {
        if (placed.current) return
        placed.current = true
        e.target.select()
      }}
      onBlur={(e) => finish(e.target.value, false)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          finish(e.currentTarget.value, true)
        } else if (e.key === "Escape") {
          e.preventDefault()
          e.stopPropagation()
          finish(null, true)
        }
      }}
    />
  )
}

/** Nothing drawn: tells when the menu it stands in has gone (after its fade). */
function Gone({ onGone }: { onGone: () => void }) {
  const latest = useRef(onGone)
  useEffect(() => {
    latest.current = onGone
  })
  useEffect(() => () => latest.current(), [])
  return null
}

/** A template on the Layouts sheet's My templates (Designer spec rd-book 3 `TemplateCell`, Studio `.k-tcell`,
 *  `.k-tilerow`, `04b`): the tile, and under it one line 22 tall with the name (12 `--ink-2`) and at its right
 *  end the "…" (24 × 22, radius 6, `--tint-on` while open) with `Rename…`, `Duplicate`, a rule and `Delete`. */
export function TemplateCell({
  tile,
  name,
  naming,
  menuOpen = false,
  onMenuClose,
  onRenameStart,
  onRename,
  onDuplicate,
  onDelete,
}: TemplateCellProps) {
  const [open, setOpen] = useState(menuOpen)
  // `Rename…` opens the field once the menu has gone: while the menu is there nothing outside it takes the focus
  const renameAsked = useRef(false)
  const renameIfAsked = () => {
    if (!renameAsked.current) return
    renameAsked.current = false
    onRenameStart()
  }
  const row = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (naming || !refocus.current) return
    refocus.current = false
    row.current?.querySelector<HTMLElement>(".pk-iconbtn")?.focus()
  }, [naming])
  return (
    <div className="pk-lsheet-cell pk-tcell" data-menu={open || undefined}>
      {tile}
      {/* the "…" stays mounted while the name is a field (only hidden), so the closing menu gives the focus
          back to nothing and the field keeps it */}
      <div ref={row} className="pk-tcell-row" data-naming={naming || undefined}>
        {naming ? (
          <NameField
            name={name}
            onDone={(next, byKey) => {
              refocus.current = byKey
              onRename(next)
            }}
          />
        ) : (
          <span className="pk-tcell-name" aria-hidden="true">
            {name}
          </span>
        )}
        <MenuTrigger
          isOpen={open}
          onOpenChange={(o) => {
            setOpen(o)
            if (!o) onMenuClose?.()
          }}
        >
              <IconButton icon="more" size={28} label={`${name}: Rename…, Duplicate, Delete`} />
              <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
                <Gone onGone={renameIfAsked} />
                {/* named by its button (React Aria) */}
                <Menu
                  standing
                  width={176}
                  onAction={(key) => {
                    if (key === "rename") renameAsked.current = true
                    else if (key === "duplicate") onDuplicate()
                    else if (key === "delete") onDelete()
                  }}
                >
                  <MenuItem id="rename">Rename…</MenuItem>
                  <MenuItem id="duplicate">Duplicate</MenuItem>
                  <MenuRule />
                  <MenuItem id="delete">Delete</MenuItem>
                </Menu>
              </FloatingPopover>
            </MenuTrigger>
      </div>
    </div>
  )
}
