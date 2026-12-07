import { Fragment, useRef } from "react"
import { createPortal } from "react-dom"
import { Menu, MenuItem, MenuRule } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { type FrameMenuCommand, type FrameMenuKind, type FrameMenuState, MENU_W, menuRows } from "./rows"
import "./FrameMenu.css"

/** Where the menu stands: a point of the window (client px) and which corner of the menu meets it. */
export interface FrameMenuAt {
  x: number
  y: number
  /** `bottom start` (default): the menu's top left corner at the point; `top start`: its bottom left. */
  placement?: "bottom start" | "top start"
}

export interface FrameMenuProps extends FrameMenuState {
  kind: FrameMenuKind
  at: FrameMenuAt
  /** A row that can act was chosen; the menu closes after it. */
  onAction: (command: FrameMenuCommand) => void
  /** Esc, a press outside it, or a row chosen. */
  onClose: () => void
  /** Its name for assistive technology. */
  label?: string
}

/** The frame menu (Designer spec rd-design 2 `FrameMenu`; hand-off rd-design 4.4, `05c`, `39`, `08`): F8's `Menu`,
 *  214 wide, floating at a point of the window (the pointer, or the selection's lower left corner from the keys)
 *  and kept inside the window less 8 px. Rows that cannot act now are off: `--ink-3`, inert. */
export function FrameMenu({ kind, at, onAction, onClose, label = "Frame", ...state }: FrameMenuProps) {
  const point = useRef<HTMLDivElement>(null)
  const groups = menuRows(kind, state)
  const off = groups.flat().flatMap((r) => (r.off ? [r.id] : []))
  return (
    <>
      {createPortal(
        <div ref={point} className="pk-frame-menu-at" aria-hidden style={{ left: at.x, top: at.y }} />,
        document.body,
      )}
      <FloatingPopover
        className="pk-menu-pop"
        triggerRef={point}
        isOpen
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        placement={at.placement ?? "bottom start"}
        offset={0}
      >
        <Menu
          standing
          width={MENU_W}
          aria-label={label}
          autoFocus="first"
          data-frame-menu={kind}
          disabledKeys={off}
          onAction={(key) => {
            onAction(key as FrameMenuCommand)
          }}
          onClose={onClose}
        >
          {groups.map((rows, g) => (
            <Fragment key={rows[0]?.id ?? g}>
              {g > 0 ? <MenuRule /> : null}
              {rows.map((r) => (
                <MenuItem key={r.id} id={r.id} keys={r.keys}>
                  {r.label}
                </MenuItem>
              ))}
            </Fragment>
          ))}
        </Menu>
      </FloatingPopover>
    </>
  )
}
