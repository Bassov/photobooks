import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react"
import {
  Button as AriaButton,
  type Key,
  type TooltipTriggerState,
  TooltipTriggerStateContext,
} from "react-aria-components"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Menu, MenuItem, MenuRule, MenuTrigger } from "../../ui/Menu/Menu"
import { Picture } from "../../ui/Picture/Picture"
import { FloatingPopover } from "../../ui/Popover/Popover"
import { Tooltip } from "../../ui/Tooltip/Tooltip"
import { UNDER } from "../float"
import { TitleField } from "../TitleField/TitleField"
import "./BookTile.css"

export interface TileBook {
  title: string
  /** Page proportions, width × height. */
  page: { w: number; h: number }
  /** The cover's width at 160 px tall. */
  coverW: number
  /** The cover picture; absent: the cover is the `face` alone (or the table's ground). */
  cover?: string | undefined
}

export interface BookTileProps {
  book: TileBook
  /** Drawn inside the cover in place of the picture (the sample book's own front face, `start/demo/face`). */
  face?: ReactNode
  /** The line under the title: `110 pages, edited 2 days ago`. */
  line: string
  onOpen: () => void
  /** A new title typed in the field over the title (trimmed, never empty, never the same). */
  onRename?: (title: string) => void
  /** `<title> (copy)` is added (spec 4.2 Duplicate); the focus stays on the "…". */
  onDuplicate?: () => void
  /** Stage item S6 asks first (`RemoveBookDialog`). */
  onRemove?: () => void
  /** Its menu open at the start (a scenario). */
  menuOpen?: boolean
  /** The title in its field at the start, selected (scenario B03). */
  defaultEditing?: boolean
}

/** The foundation's tooltip delay (`ui/Tooltip`). */
const TIP_DELAY = 300
/** A zero-width space: the renamed title's line keeps its height under the field. */
const ZWSP = String.fromCharCode(0x200b)

/** A book on Start (spec rd-start 3 `BookTile`, 4.2; Studio `.k-book`): the cover is the button that
 *  opens it, the title is text (cut with an ellipsis, whole in a tooltip only when cut), the line under
 *  it, and the "…" with Open, Rename, Duplicate and Remove…. Rename puts `TitleField` over the title;
 *  afterwards (Enter, Esc) the focus is on the "…". */
export function BookTile({
  book,
  face,
  line,
  onOpen,
  onRename,
  onDuplicate,
  onRemove,
  menuOpen = false,
  defaultEditing = false,
}: BookTileProps) {
  const titleId = useId()
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLElement>(null)
  const [editing, setEditing] = useState(defaultEditing)
  const refocus = useRef(false)
  useEffect(() => {
    if (editing || !refocus.current) return
    refocus.current = false
    root.current?.querySelector<HTMLElement>(".pk-book-t .pk-iconbtn")?.focus()
  }, [editing])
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
    else if (key === "rename") {
      leave()
      setEditing(true)
    } else if (key === "duplicate") onDuplicate?.()
    else if (key === "remove") onRemove?.()
  }
  const done = (next: string | null, back: boolean) => {
    if (next !== null) onRename?.(next)
    refocus.current = back
    setEditing(false)
  }
  return (
    <div ref={root} className="pk-booktile" role="listitem">
      <AriaButton
        className="pk-book-cover"
        aria-label={`Open ${book.title}`}
        onPress={onOpen}
        style={{ width: book.coverW, aspectRatio: `${String(book.page.w)} / ${String(book.page.h)}` }}
      >
        {face ??
          // a book's file has no tone: it waits on the cover's own ground, the table (Designer Spec
          // rd-demo-book-1 3); a given face (the sample's front) waits in its own way
          (book.cover !== undefined ? <Picture src={book.cover} alt="" draggable={false} /> : null)}
      </AriaButton>
      <div className="pk-book-t">
        <div className="pk-book-words">
          {editing ? (
            // the field lies over the title's own line: the line keeps its height (a zero-width space)
            <b id={titleId} className="pk-book-title is-edit">
              {ZWSP}
              <TitleField value={book.title} onDone={done} />
            </b>
          ) : (
            <b ref={title} id={titleId} className="pk-book-title" onPointerEnter={enter} onPointerLeave={leave}>
              {book.title}
            </b>
          )}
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
