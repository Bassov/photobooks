import { useEffect, useId, useMemo, useRef, useState } from "react"
import {
  Button as AriaButton,
  type Key,
  type TooltipTriggerState,
  TooltipTriggerStateContext,
} from "react-aria-components"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { Tooltip } from "../../ui/Tooltip/Tooltip"
import { UNDER } from "../float"
import "./BookTile.css"

export interface TileBook {
  title: string
  /** Page proportions, width × height. */
  page: { w: number; h: number }
  /** The cover's width at 160 px tall. */
  coverW: number
  /** The cover picture. */
  cover: string
}

export interface BookTileProps {
  book: TileBook
  /** The line under the title: `26 pages, edited 2 days ago`. */
  line: string
  onOpen: () => void
  /** Stage item S5 puts the title field over the title. */
  onRename?: () => void
  /** Stage item S5. */
  onDuplicate?: () => void
  /** Stage item S6 asks first (`RemoveBookDialog`). */
  onRemove?: () => void
  /** Its menu open at the start (a scenario). */
  menuOpen?: boolean
}

/** The foundation's tooltip delay (`ui/Tooltip`). */
const TIP_DELAY = 300

/** A book on Start (spec rd-start 3 `BookTile`, 4.2; Studio `.k-book`): the cover is the button that
 *  opens it, the title is text (cut with an ellipsis, whole in a tooltip only when cut), the line under
 *  it, and the "…" with Open, Rename, Duplicate and Remove…. */
export function BookTile({ book, line, onOpen, onRename, onDuplicate, onRemove, menuOpen }: BookTileProps) {
  const titleId = useId()
  const title = useRef<HTMLElement>(null)
  const [tip, setTip] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const enter = () => {
    const el = title.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setTip(true), TIP_DELAY)
  }
  const leave = () => {
    window.clearTimeout(timer.current)
    setTip(false)
  }
  const tipState = useMemo<TooltipTriggerState>(
    () => ({ isOpen: tip, shouldSkipAnimation: false, open: () => setTip(true), close: () => setTip(false) }),
    [tip],
  )
  const act = (key: Key) => {
    if (key === "open") onOpen()
    else if (key === "rename") onRename?.()
    else if (key === "duplicate") onDuplicate?.()
    else if (key === "remove") onRemove?.()
  }
  return (
    <div className="pk-book" role="listitem">
      <AriaButton
        className="pk-book-cover"
        aria-label={`Open ${book.title}`}
        onPress={onOpen}
        style={{ width: book.coverW, aspectRatio: `${String(book.page.w)} / ${String(book.page.h)}` }}
      >
        <img src={book.cover} alt="" draggable={false} />
      </AriaButton>
      <div className="pk-book-t">
        <div className="pk-book-words">
          <b ref={title} id={titleId} className="pk-book-title" onPointerEnter={enter} onPointerLeave={leave}>
            {book.title}
          </b>
          <span className="pk-book-line">{line}</span>
          {/* React Aria's Tooltip reads its state from the trigger's context: given here, so the title
              (text, not a tab stop) needs no trigger of its own */}
          <TooltipTriggerStateContext.Provider value={tipState}>
            <Tooltip label={book.title} triggerRef={title} />
          </TooltipTriggerStateContext.Provider>
        </div>
        <MenuTrigger defaultOpen={menuOpen}>
          <IconButton icon="more" label="More" aria-describedby={titleId} />
          {/* 176 wide, 8 px under its button, right edges in line (spec 3) */}
          <FloatingPopover className="pk-menu-pop" placement="bottom end" offset={UNDER}>
            {/* named by its button (React Aria), which the title describes */}
            <Menu standing width={176} onAction={act}>
              <MenuItem id="open">Open</MenuItem>
              <MenuItem id="rename">Rename</MenuItem>
              <MenuItem id="duplicate">Duplicate</MenuItem>
              <MenuRule />
              <MenuItem id="remove">Remove…</MenuItem>
            </Menu>
          </FloatingPopover>
        </MenuTrigger>
      </div>
    </div>
  )
}
