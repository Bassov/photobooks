import { Fragment, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { PASS, type PartValues, pickOf, shownAt, shownText } from "../typing"
import { charRect, shownChars } from "./caretAt"
import { entersOf, type PickRow, pickRows, upright } from "./pickRows"
import "./TextFrame.css"

/* What typing draws over a text's lines (rd-prod-w3 §3 KD3, R6; hand-off rd-design 4.6; addendum rd-design-2-1 1.2):
   the caret, the picked words' ground with its Enter pieces, and the count of lines left out. Read from the DOM of
   the text's box after layout, so it draws over any text element: the kit's `TextFrame` (whose lines hold the caret,
   `caretLines`) or a text set by someone else (the caret drawn over it). */

export interface TextMarksProps {
  /** The text's box (`.pk-text-frame-box`): its first child holds the lines. Read after each layout; the marks go in
   *  it, after the lines. */
  measure: () => Element | null
  /** Where the caret stands in `text` (lines joined by line breaks); null at rest: no caret, no pick. */
  at: number | null
  /** Where a pick began (addendum rd-design-2-1 1.1); the ground lies under the picked words. */
  from?: number
  /** The text, a live part one character (`design/typing.ts`). */
  text: string
  /** What its live parts say. */
  values?: PartValues
  /** Its style: a Title draws an Enter's piece only on an empty line. */
  textStyle?: "title" | "body" | "caption"
  /** What else moves the type (its box's size, the lines it shows): measured again when it changes. */
  watch?: string
  /** The lines left out (the hidden-line rule), told after each measure. */
  onHidden?: (lines: number) => void
}

/** The caret drawn over the lines, in the box's own px. */
interface CaretBox {
  left: number
  top: number
  height: number
}

interface Marks {
  box: HTMLElement | null
  rows: readonly PickRow[]
  caret: CaretBox | null
}

const NO_MARKS: Marks = { box: null, rows: [], caret: null }

/** The caret, the picked ground and its Enter pieces over the text in `measure()`'s box, and its lines left out. */
export function TextMarks({ measure, at, from, text, values, textStyle = "title", watch = "", onHidden }: TextMarksProps) {
  const [marks, setMarks] = useState<Marks>(NO_MARKS)
  // the latest callbacks, so a host's new closure each render measures nothing again
  // (and `values` by its key: a host's new object each render measures nothing again)
  const calls = useRef({ measure, onHidden, values })
  useLayoutEffect(() => {
    calls.current = { measure, onHidden, values }
  })
  const valuesKey = JSON.stringify(values ?? null)
  useLayoutEffect(() => {
    const read = () => {
      const { values } = calls.current
      const el = calls.current.measure()
      const inner = el?.firstElementChild
      if (!(el instanceof HTMLElement) || !inner) {
        setMarks(NO_MARKS)
        return
      }
      calls.current.onHidden?.(hiddenLines(el, inner))
      const pick = at === null ? null : pickOf(from === undefined ? { caret: at } : { caret: at, from })
      const rows = pick
        ? pickRows(el, inner, shownAt(text, pick[0], values), shownAt(text, pick[1], values), entersOf(text, values, textStyle))
        : []
      const caret = at === null || inner.querySelector("[data-caret]") ? null : caretOver(el, inner, shownAt(text, at, values))
      const next = { box: el, rows, caret }
      setMarks((old) =>
        old.box === next.box && JSON.stringify([old.rows, old.caret]) === JSON.stringify([next.rows, next.caret]) ? old : next,
      )
    }
    read()
    let live = true
    void document.fonts.ready.then(() => {
      if (live) read()
    })
    return () => {
      live = false
    }
  }, [at, from, text, valuesKey, textStyle, watch])
  const { box, rows, caret } = marks
  const picked = at !== null && rows.length > 0
  // the ground stays behind the type in the box's own layer (`[data-pick]`, TextFrame.css)
  useLayoutEffect(() => {
    if (!box) return
    box.toggleAttribute("data-pick", picked)
    return () => {
      box.removeAttribute("data-pick")
    }
  }, [box, picked])
  if (!box || (!picked && !caret)) return null
  return createPortal(
    <>
      {picked
        ? rows.map((r) => (
            <i
              key={`${String(r.left)} ${String(r.top)}`}
              className="pk-text-pick"
              aria-hidden
              style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
            />
          ))
        : null}
      {caret ? (
        <span
          className="pk-text-caret"
          data-caret=""
          data-over=""
          style={{ left: caret.left, top: caret.top, height: caret.height }}
        />
      ) : null}
    </>,
    box,
  )
}

/** The text's lines as the page shows them (live parts said), with the caret at `at` among them (null: none): for a
 *  host that sets the lines itself (the kit's `TextFrame`); `TextMarks` then draws no caret of its own. */
export function caretLines(text: string, at: number | null, values: PartValues | undefined): ReactNode {
  const i0 = at === null ? -1 : Math.min(Math.max(at, 0), text.length)
  const marked = i0 < 0 ? text : text.slice(0, i0) + PASS + text.slice(i0)
  const parts: ReactNode[] = []
  shownText(marked, values).split("\n").forEach((line, n) => {
    if (n > 0) parts.push(<br key={`br-${String(n)}`} />)
    const i = line.indexOf(PASS)
    parts.push(
      <Fragment key={`l-${String(n)}`}>
        {i < 0 ? (
          line
        ) : (
          <>
            {line.slice(0, i)}
            <span className="pk-text-caret" data-caret="" />
            {line.slice(i + 1)}
          </>
        )}
      </Fragment>,
    )
  })
  return parts
}

/** The lines left out: all the text's lines less those that show whole in the box (and, for the title, its two). */
export function hiddenLines(el: HTMLElement, inner: Element): number {
  const lh = parseFloat(getComputedStyle(inner).lineHeight)
  if (!(lh > 0) || inner.scrollHeight === 0) return 0
  const cs = getComputedStyle(el)
  const room = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
  const all = Math.round(inner.scrollHeight / lh)
  const shown = Math.min(Math.floor((inner.clientHeight + 0.5) / lh), Math.floor((room + 0.5) / lh))
  return Math.max(0, all - Math.max(shown, 0))
}

/** Where the caret stands at the shown offset `s` of the lines in `inner`, in the box's own px: after the character
 *  before it on its line, else before the one after it, else at the lines' start, a line high. */
function caretOver(box: HTMLElement, inner: Element, s: number): CaretBox {
  return upright(box, () => {
    const outer = box.getBoundingClientRect()
    const k = box.offsetWidth > 0 ? outer.width / box.offsetWidth : 1
    const chars = shownChars(inner)
    const before = chars[s - 1]
    const after = chars[s]
    const b = before && before.ch !== "\n" ? charRect(before) : null
    const a = !b && after ? charRect(after) : null
    const r = b ?? a
    const lines = inner.getBoundingClientRect()
    const line = (parseFloat(getComputedStyle(inner).lineHeight) || 0) * k
    const x = b ? b.right : a ? a.left : lines.left
    const top = r ? r.top : lines.top
    const height = r ? r.height : line
    const round = (v: number) => Math.round(v * 100) / 100
    return { left: round((x - outer.left) / k), top: round((top - outer.top) / k), height: round(height / k) }
  })
}
