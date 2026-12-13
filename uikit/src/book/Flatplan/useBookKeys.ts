import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { SpreadActions } from "./Flatplan"

/* The whole book's keys (Designer spec rd-book 4.7; hand-off 4.7, `33` row 1). Every cell takes focus; the book is
   one Tab stop (roving focus): Tab enters at the cell last focused, else the first spread. ← → walk the cells in
   reading order, ↑ ↓ keep the column, Home and End go to the first and last spread. Enter is the cell's own
   (`FlatplanCell`). `S`, Del, Alt ↑ and Alt ↓ work on spreads only; Shift F10 (or the menu key) opens a spread's
   "…" menu, which is out of the Tab order. A moved spread keeps the focus, a deleted one hands it to the spread now
   in its place (or the one before at the end); the status line says where a spread moved. */

/** The cells' names in the grid's order: the cover, the front endpaper, the spreads by key, the back endpaper and
 *  the back cover. */
const FRONT = ["cover", "front"] as const
const BACK = ["back-end", "back"] as const
const spreadId = (key: number) => `spread-${String(key)}`

/** The grid's columns as laid out (five at 1440, fewer in a narrow window). */
const columnsOf = (grid: HTMLElement) =>
  Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length)

export interface BookKeys {
  /** The cell's tabIndex: 0 for the book's one Tab stop, -1 for the others. */
  tabIndexAt: (at: number) => 0 | -1
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void
  onFocus: (e: FocusEvent<HTMLDivElement>) => void
  onBlur: (e: FocusEvent<HTMLDivElement>) => void
  /** The status line's sentence after a move, until another key, a press or the focus leaving the book. */
  said: { text: string; id: number } | null
  /** A press in the book: the status line goes. */
  hush: () => void
  /** A spread's menu closed: if the keys opened it, the focus goes back to the cell in its place. */
  onMenuClose: () => void
}

export function useBookKeys(
  grid: RefObject<HTMLDivElement | null>,
  keys: readonly number[],
  actions: SpreadActions | undefined,
  focusAt: number | undefined,
): BookKeys {
  const ids = useMemo(() => [...FRONT, ...keys.map(spreadId), ...BACK], [keys])
  const [current, setCurrent] = useState(() => {
    const k = keys[focusAt ?? 0]
    return k === undefined ? "cover" : spreadId(k)
  })
  const first = keys[0]
  const stop = ids.includes(current) ? current : first === undefined ? "cover" : spreadId(first)
  // the focus to give once the book has changed (a move, a delete) or as a scenario opens (WB04)
  const pending = useRef(focusAt !== undefined)
  // the place of the cell whose menu the keys opened (Shift F10)
  const menuFrom = useRef<number | null>(null)
  const [said, setSaid] = useState<{ text: string; id: number } | null>(null)

  useLayoutEffect(() => {
    if (!pending.current) return
    pending.current = false
    const el = grid.current?.children[ids.indexOf(stop)]
    if (el instanceof HTMLElement) el.focus()
  }, [grid, ids, stop])

  /** The cell `target` is in, as its place in the grid (-1 outside a cell, e.g. a menu in a portal). */
  const placeOf = (target: EventTarget) => {
    const g = grid.current
    const cell = g && target instanceof Element ? target.closest(".pk-fp-cell") : null
    return g && cell?.parentElement === g ? Array.prototype.indexOf.call(g.children, cell) : -1
  }

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const id = ids[placeOf(e.target)]
    if (id) setCurrent(id)
  }

  const hush = useCallback(() => {
    setSaid(null)
  }, [])

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    // the focus leaves the book (not lost while a moved cell is put back in its place)
    const to = e.relatedTarget
    if (to instanceof Node && !e.currentTarget.contains(to)) setSaid(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const g = grid.current
    const at = placeOf(e.target)
    if (e.defaultPrevented || !g || at < 0 || e.ctrlKey || e.metaKey) return
    const id = ids[at]
    const index = keys.findIndex((k) => spreadId(k) === id)
    const go = (to: number) => {
      const el = g.children[to]
      if (el instanceof HTMLElement) el.focus()
    }
    const vertical = e.key === "ArrowUp" || e.key === "ArrowDown"
    if (e.altKey) {
      if (!vertical) return
      e.preventDefault()
      const text = index >= 0 ? actions?.onMove?.(index, e.key === "ArrowUp" ? -1 : 1) : null
      if (!text) return
      pending.current = true
      setSaid((s) => ({ text, id: (s?.id ?? 0) + 1 }))
      return
    }
    // the arrows walk the cells as drawn: cells away from the book (endpapers off, rd-cover C13) are stepped over
    const drawn = [...g.children].filter((c) => !(c instanceof HTMLElement && c.hidden))
    const seen = drawn.indexOf(g.children[at] as Element)
    const walk = (by: number) => {
      const el = drawn[seen + by]
      if (el instanceof HTMLElement) el.focus()
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (key === "ArrowLeft") walk(-1)
    else if (key === "ArrowRight") walk(1)
    else if (key === "ArrowUp") walk(-columnsOf(g))
    else if (key === "ArrowDown") walk(columnsOf(g))
    else if (key === "Home") go(FRONT.length)
    else if (key === "End") go(FRONT.length + keys.length - 1)
    else if (key === "s" && !e.shiftKey) {
      if (index >= 0) actions?.onShuffle(index)
    } else if (key === "Delete" || key === "Backspace") {
      if (index < 0 || !actions) return
      const next = keys[index + 1] ?? keys[index - 1]
      if (keys.length > 1 && next !== undefined) {
        setCurrent(spreadId(next))
        pending.current = true
      }
      actions.onDelete(index)
    } else if ((key === "F10" && e.shiftKey) || key === "ContextMenu") {
      const more = g.children[at]?.querySelector<HTMLElement>(".pk-fp-end [aria-haspopup]")
      if (!more) return
      menuFrom.current = at
      more.click()
    } else return
    e.preventDefault()
    setSaid(null)
  }

  const tabIndexAt = (at: number) => (ids[at] === stop ? 0 : -1)

  // a menu opened from the keys gives the focus back to the cell in its place (the "…" it would go back to is
  // away once the cell has no focus; after Delete the next spread stands there)
  const onMenuClose = useCallback(() => {
    const at = menuFrom.current
    menuFrom.current = null
    if (at === null) return
    requestAnimationFrame(() => {
      const g = grid.current
      if (!g || g.contains(document.activeElement)) return
      const el = g.children[Math.min(at, g.children.length - 1)]
      if (el instanceof HTMLElement) el.focus()
    })
  }, [grid])

  return { tabIndexAt, onKeyDown, onFocus, onBlur, said, hush, onMenuClose }
}
