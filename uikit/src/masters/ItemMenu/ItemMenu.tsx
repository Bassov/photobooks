import { useRef } from "react"
import { createPortal } from "react-dom"
import { Menu, MenuItem, MenuRule } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import "./ItemMenu.css"

/** The menu's width: the frame menu's (Studio `_masters.js` `MENU_W`). */
export const ITEM_MENU_W = 214

/** A row of a master's item's menu. */
export type ItemMenuCommand = "override" | "hide" | "edit" | "reset"

/** Whose menu: a master's item as it comes (`master`), or an item changed on this spread (`changed`, M13). */
export type ItemMenuKind = "master" | "changed"

interface Row {
  id: ItemMenuCommand
  label: string
  keys?: string
  /** A rule above the row. */
  rule?: boolean
}

/** Studio `_masters.js` `ITEM_MENU` and `CHANGED_MENU`: SPEC's words. A changed item's menu has no clipboard,
 *  order or Delete rows (hand-off 4.5). */
const ROWS: Readonly<Record<ItemMenuKind, readonly Row[]>> = {
  master: [
    { id: "override", label: "Override on this spread" },
    { id: "hide", label: "Hide on this spread" },
  ],
  changed: [
    { id: "edit", label: "Edit text", keys: "Enter" },
    { id: "reset", label: "Reset to master", rule: true },
    { id: "hide", label: "Hide on this spread" },
  ],
}

export interface ItemMenuProps {
  /** `master` (two rows, 68 tall) or `changed` (four, 107 tall). */
  kind?: ItemMenuKind
  /** The point of the window (client px) its top left corner meets: the pointer. */
  at: { x: number; y: number }
  /** A row was chosen; the menu closes after it. */
  onAction: (command: ItemMenuCommand) => void
  /** Esc, a press outside it, or a row chosen. */
  onClose: () => void
}

/** The menu of a master's item on a spread (rd-masters Spec 3 `ItemMenu`, kind master; hand-off 4.5, `06d`): the
 *  frame menu's look and place (rd-design `FrameMenu`, its pattern copied): F8's `Menu`, 214 wide, at the pointer
 *  and kept inside the window; two rows, 68 tall. A changed item's (M13, `49`): `Edit text` `Enter`, a rule,
 *  `Reset to master`, `Hide on this spread`, 107 tall. */
export function ItemMenu({ kind = "master", at, onAction, onClose }: ItemMenuProps) {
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
          aria-label={kind === "changed" ? "Changed item" : "Master item"}
          autoFocus="first"
          data-item-menu={kind}
          onAction={(key) => {
            onAction(key as ItemMenuCommand)
          }}
          onClose={onClose}
        >
          {ROWS[kind].flatMap((r) => [
            ...(r.rule ? [<MenuRule key={`${r.id}-rule`} />] : []),
            <MenuItem key={r.id} id={r.id} keys={r.keys}>
              {r.label}
            </MenuItem>,
          ])}
        </Menu>
      </FloatingPopover>
    </>
  )
}
