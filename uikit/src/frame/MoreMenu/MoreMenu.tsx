import { useEffect, useState } from "react"
import type { Key } from "react-aria-components"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"

/** 8 px under its button (hand-off 4.5). */
const UNDER = 8

export type MoreAction = "preview" | "shortcuts" | "settings"

const NONE_OFF: readonly MoreAction[] = []

export interface MoreMenuProps {
  /** Under 900 Preview leaves the bar and is the menu's first row, above a rule (spec 4.4). */
  withPreview?: boolean
  /** While the book is made Preview is off, in the bar and in the menu. */
  previewOff?: boolean
  /** Open from the start (scenario A12). */
  defaultOpen?: boolean | undefined
  onAction?: ((action: MoreAction) => void) | undefined
  /** Rows drawn off (the holder's reasons; `previewOff` adds Preview). */
  off?: readonly MoreAction[] | undefined
}

/** The top bar's "…" menu (Studio board `02c`, hand-off 4.5): F8 `Menu` under its button, 8 px, right edges in
 *  line, 188 wide; the button is `--tint-on` while open. Rows: `Shortcuts` with the key `?`, `Settings`; nothing
 *  that has a button elsewhere is repeated. The Start screen's "…" is the same menu. */
export function MoreMenu({
  withPreview = false,
  previewOff = false,
  defaultOpen = false,
  onAction,
  off = NONE_OFF,
}: MoreMenuProps) {
  const [open, setOpen] = useState(false)
  // React Aria places the menu once, when it opens: a scenario that starts open waits for the bar's typefaces,
  // which move the button
  useEffect(() => {
    if (!defaultOpen) return
    let live = true
    void document.fonts.ready.then(() => {
      if (live) setOpen(true)
    })
    return () => {
      live = false
    }
  }, [defaultOpen])
  const act = (key: Key) => onAction?.(key as MoreAction)
  return (
    <MenuTrigger isOpen={open} onOpenChange={setOpen}>
      <IconButton icon="more" label="More" />
      <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
        {/* named by its button (React Aria) */}
        <Menu standing width={188} onAction={act} disabledKeys={previewOff ? ["preview", ...off] : off}>
          {withPreview ? <MenuItem id="preview">Preview</MenuItem> : null}
          {withPreview ? <MenuRule /> : null}
          <MenuItem id="shortcuts" keys="?">
            Shortcuts
          </MenuItem>
          <MenuItem id="settings">Settings</MenuItem>
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
  )
}
