import { Fragment, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react"
import { createPortal } from "react-dom"
import { IconButton } from "../../ui/IconButton/IconButton"
import { Kbd } from "../../ui/Kbd/Kbd"
import { capsFor, isMac, KEY_WORDS, SHORTCUT_COLUMNS, type ShortcutGroup } from "./shortcuts"
import "./ShortcutsSheet.css"

export interface ShortcutsSheetProps {
  /** The frame's root (`.pk-frame`): the scrim covers it, and its width rules fold the sheet (spec 2, 4.6). */
  holder: HTMLElement
  /** Esc, × or a click on the scrim. The caller gives the focus back to the opener. */
  onClose: () => void
  /** The rows shown, by what they do (`ShortcutRow.what`); default: all. A group left empty leaves with its
   *  heading, a column left empty leaves too (Designer Spec rd-prod-w2 §12: the product shows the keys it has). */
  rows?: readonly string[] | undefined
}

/** The sheet's columns with only the rows kept. */
export function columnsWith(rows: readonly string[] | undefined): readonly (readonly ShortcutGroup[])[] {
  if (rows === undefined) return SHORTCUT_COLUMNS
  const kept = new Set(rows)
  return SHORTCUT_COLUMNS.map((groups) =>
    groups.map((g) => ({ ...g, rows: g.rows.filter((r) => kept.has(r.what)) })).filter((g) => g.rows.length > 0),
  ).filter((groups) => groups.length > 0)
}

/** Which edges of the scrolling part have content beyond them, and whether it scrolls (rd-foundation-1 3). */
function useEdges(ref: RefObject<HTMLDivElement | null>) {
  const [edges, setEdges] = useState({ above: false, below: false, scrolls: false })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const max = el.scrollHeight - el.clientHeight
      const next = { above: el.scrollTop > 0.5, below: el.scrollTop < max - 0.5, scrolls: max > 0.5 }
      setEdges((was) =>
        was.above === next.above && was.below === next.below && was.scrolls === next.scrolls ? was : next,
      )
    }
    update()
    const watch = new ResizeObserver(update)
    watch.observe(el)
    el.addEventListener("scroll", update, { passive: true })
    return () => {
      watch.disconnect()
      el.removeEventListener("scroll", update)
    }
  }, [ref])
  return edges
}

const TABBABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Keeps the focus inside `ref` while it stands, with no dependency the product's root lacks: the first tabbable
 *  takes it on open, Tab and Shift Tab wrap at the ends, and a focus that lands outside comes back. */
function useFocusTrap(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const tabbables = () => Array.from(root.querySelectorAll<HTMLElement>(TABBABLE))
    tabbables()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return
      const list = tabbables()
      const at = list.findIndex((el) => el === document.activeElement)
      const step = e.shiftKey ? list.length - 1 : 1
      const next = at < 0 ? (e.shiftKey ? list.length - 1 : 0) : (at + step) % list.length
      e.preventDefault()
      list[next]?.focus()
    }
    const onFocusIn = (e: FocusEvent) => {
      if (e.target instanceof Node && !root.contains(e.target)) tabbables()[0]?.focus()
    }
    document.addEventListener("keydown", onKey, true)
    document.addEventListener("focusin", onFocusIn)
    return () => {
      document.removeEventListener("keydown", onKey, true)
      document.removeEventListener("focusin", onFocusIn)
    }
  }, [ref])
}

/** The Shortcuts sheet (Studio board `02d`, kit.css `.k-keysheet`, `.k-keycols`, `.k-keyrow`; hand-off 4.6, spec
 *  rd-frame 3 and 4.6): the Finish sheet's material on its scrim, 936 wide, × at the top right, three columns of
 *  groups; a row is what it does and its keys. Under 1100 (the frame's width) two columns, 640 wide. In a short
 *  frame the columns scroll inside; the title and × stay. Focus goes to × and stays inside while it is open. */
export function ShortcutsSheet({ holder, onClose, rows }: ShortcutsSheetProps) {
  const columns = columnsWith(rows)
  const middle = useRef<HTMLDivElement>(null)
  const edges = useEdges(middle)
  const sheet = useRef<HTMLDivElement>(null)
  useFocusTrap(sheet)
  const mac = isMac()
  // Esc closes, before a tooltip or the menu underneath may take it
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      close.current()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [])
  return createPortal(
    <div
      className="pk-keyscrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={sheet} className="pk-keysheet" role="dialog" aria-modal="true" aria-label="Shortcuts">
        <IconButton icon="x" label="Close" keys="Esc" onPress={onClose} />
        <h2 className="pk-keysheet-title">Shortcuts</h2>
        <div
          ref={middle}
          className="pk-keymid"
          data-above={edges.above ? "" : undefined}
          data-below={edges.below ? "" : undefined}
          // focusable only while it scrolls, so the keyboard can scroll it (rd-foundation-1 3)
          tabIndex={edges.scrolls ? 0 : undefined}
          role={edges.scrolls ? "group" : undefined}
          aria-label={edges.scrolls ? "Shortcuts list" : undefined}
        >
          <div className="pk-keycols">
            {columns.map((groups, c) => (
              <div className="pk-keycol" key={c}>
                {groups.map((g) => (
                  <Fragment key={g.head}>
                    <h3 className="pk-keyhead">{g.head}</h3>
                    {g.rows.map((r) => (
                      <div className="pk-keyrow" key={r.what}>
                        <span className="pk-keyrow-what">{r.what}</span>
                        <span className="pk-keyrow-keys">
                          {capsFor(r.keys, mac).map((k, i) =>
                            KEY_WORDS.has(k) ? <span key={i}>{k}</span> : <Kbd key={i}>{k}</Kbd>,
                          )}
                        </span>
                      </div>
                    ))}
                  </Fragment>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    holder,
  )
}
