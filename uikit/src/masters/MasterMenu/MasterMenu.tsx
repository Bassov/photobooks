import { type ContextType, useEffect, useMemo, useRef, useState } from "react"
import { Text, TooltipTriggerStateContext } from "react-aria-components"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { Tooltip } from "../../ui/Tooltip/Tooltip"
import "./MasterMenu.css"

/** The menu stands 6 px under "…", right edges together (Studio `09b`: menu 540, 268, 216 wide). */
const UNDER = 6
const WIDTH = 216
/** The off row's tooltip: 12 px right of the row, so 6 px from the menu's edge (Studio kit.css `.k-mi.has-tip`). */
const TIP_GAP = 12
/** Under the pointer the off row's tooltip waits as every tooltip does (Spec 4.1). */
const TIP_DELAY = 300
/** What the tooltip needs beside the row: the gap, its 234 px and React Aria's 12 px from the window's edge. */
const TIP_ROOM = TIP_GAP + 234 + 12

type TipSide = "end" | "start" | "bottom"

/** Beside the menu on the right as drawn; in a window with no room there, on the left; with room on neither side (a
 *  phone), under the row, where React Aria keeps it inside the window (D10.11). */
function tipSide(row: Element): TipSide {
  const r = row.getBoundingClientRect()
  if (document.documentElement.clientWidth - r.right >= TIP_ROOM) return "end"
  if (r.left >= TIP_ROOM) return "start"
  return "bottom"
}

/** The tooltip's state while it stands: the menu decides when (the pointer's wait, the menu closing). */
const SHOWN: NonNullable<ContextType<typeof TooltipTriggerStateContext>> = {
  isOpen: true,
  shouldSkipAnimation: false,
  open: () => undefined,
  close: () => undefined,
}

/** Why `Delete` is off on the default master (hand-off 4.1: today's words). */
export const DEFAULT_FIRST = "Make another master the default first"

export interface MasterMenuProps {
  letter: string
  name: string
  /** New spreads take this master: the middle row is ticked and `Delete` is off. */
  isDefault: boolean
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** The off row's tooltip standing as the scenario opens (MR04). */
  tipOpen?: boolean
  onDefault: () => void
  onDelete: () => void
  /** `Rename`: the name typed in place (`NameInPlace`, M4). */
  onRename?: () => void
}

/** A master's "…" in its label row and its menu (rd-masters Spec 3 `MasterMenu`, 4.1; Studio `09b`, `47`): 216 wide,
 *  `Rename`, `Default for new spreads` with the 13 px tick on the default master, a rule, `Delete`. On the default
 *  master `Delete` is off: `--ink-3`, `aria-disabled`, out of the arrow order (React Aria), so its sentence is also
 *  the row's description; under the pointer, after 300 ms, the plain tooltip stands beside the menu, centred on the
 *  row. "…" is 24 × 22 (MastersRow.css), `--tint-on` while the menu is open, and not a Tab stop. */
export function MasterMenu({
  letter,
  name,
  isDefault,
  isOpen,
  onOpenChange,
  tipOpen = false,
  onDefault,
  onDelete,
  onRename,
}: MasterMenuProps) {
  // the off row the tooltip stands beside, once it is in the page
  const [rowEl, setRowEl] = useState<Element | null>(null)
  const row = useMemo(() => ({ current: rowEl }), [rowEl])
  const [tip, setTip] = useState(tipOpen)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const off = isDefault
  const standing = off && isOpen && tip && rowEl?.isConnected === true
  // the side the tooltip stands on, again whenever the window changes width
  const [side, setSide] = useState<TipSide>("end")
  useEffect(() => {
    if (!standing || !rowEl) return
    const place = () => setSide(tipSide(rowEl))
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [standing, rowEl])
  return (
    <>
    <MenuTrigger
      isOpen={isOpen}
      onOpenChange={(o) => {
        if (!o) {
          clearTimeout(timer.current)
          setTip(false)
        }
        onOpenChange(o)
      }}
    >
      <IconButton
        icon="more"
        size={28}
        label={`Master ${letter}, ${name}: Rename, Default for new spreads, Delete`}
        excludeFromTabOrder
      />
      <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
        {/* named by its button (React Aria) */}
        <Menu
          standing
          width={WIDTH}
          onAction={(key) => {
            if (key === "rename") onRename?.()
            else if (key === "default") {
              if (!isDefault) onDefault()
            } else if (key === "delete") onDelete()
          }}
        >
          <MenuItem id="rename">Rename</MenuItem>
          <MenuItem id="default" checked={isDefault}>
            Default for new spreads
          </MenuItem>
          <MenuRule />
          <MenuItem
            id="delete"
            textValue="Delete"
            isDisabled={off}
            onPointerEnter={(e) => {
              if (!off) return
              setRowEl(e.currentTarget)
              clearTimeout(timer.current)
              timer.current = setTimeout(() => setTip(true), TIP_DELAY)
            }}
            onPointerLeave={() => {
              clearTimeout(timer.current)
              setTip(false)
            }}
          >
            Delete
            {off ? (
              <Text
                slot="description"
                className="pk-mmenu-desc"
                ref={(el: HTMLElement | null) => {
                  // the menu just opened: the row it is in (a scenario's tooltip stands beside it at once)
                  if (el) setRowEl(el.closest(".pk-mi"))
                }}
              >
                {DEFAULT_FIRST}
              </Text>
            ) : null}
          </MenuItem>
        </Menu>
      </FloatingPopover>
    </MenuTrigger>
    {standing ? (
      // React Aria's tooltip reads its trigger's state from context even when it stands alone on `triggerRef`
      <TooltipTriggerStateContext.Provider value={SHOWN}>
        <Tooltip label={DEFAULT_FIRST} triggerRef={row} isOpen placement={side} offset={TIP_GAP} />
      </TooltipTriggerStateContext.Provider>
    ) : null}
    </>
  )
}
