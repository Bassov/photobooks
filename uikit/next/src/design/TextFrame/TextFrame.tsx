import { Fragment, type ReactNode, useLayoutEffect, useRef } from "react"
import type { Frame } from "../../book/demo/layouts"
import { place } from "../demo/place"
import "./TextFrame.css"

export interface TextFrameProps {
  /** The frame's box: fractions of the spread (or of its turned box). */
  frame: Frame
  /** Its lines; none for an empty frame. */
  lines?: readonly string[]
  /** `title` (the serif 2.2cqw) or `body` (0.92cqw, lines that wrap). */
  textStyle?: "title" | "body"
  /** Typed in: where the caret stands in the text (lines joined by line breaks); null at rest. */
  caret?: number | null
  /** Whether text is left out (measured after layout and as it changes): the selection layer draws the `+`. */
  onOver?: (over: boolean) => void
}

/** A text frame on the page in Design (Designer spec rd-design 3 `TextFrame`; hand-off rd-design 4.6; Studio kit.css
 *  `.k-btext`, `.is-body`, `.is-void`, `.k-caret`): the type alone, whole lines only; the caret while typed in;
 *  empty and not typed in, the empty frame's edge and the word `Text`. Lines, handles and the `+` (`TextOver`) are
 *  the selection layer's. */
export function TextFrame({ frame, lines = [], textStyle = "title", caret = null, onOver }: TextFrameProps) {
  const box = useRef<HTMLDivElement>(null)
  const told = useRef<boolean | null>(null)
  const empty = lines.every((l) => l === "")
  const text = lines.join("\n")
  useLayoutEffect(() => {
    const el = box.current
    const inner = el?.firstElementChild
    if (!el || !inner) return
    const measure = () => {
      const over = el.scrollHeight > el.clientHeight + 1 || inner.scrollHeight > inner.clientHeight + 1
      if (told.current === over) return
      told.current = over
      onOver?.(over)
    }
    measure()
    let live = true
    void document.fonts.ready.then(() => {
      if (live) measure()
    })
    return () => {
      live = false
    }
  }, [text, textStyle, caret, frame.w, frame.h, onOver])
  return (
    <div
      className="pk-text-frame"
      data-style={textStyle}
      data-empty={empty && caret === null ? "" : undefined}
      style={place(frame)}
    >
      <div ref={box} className="pk-text-frame-box">
        <div>{withCaret(text, caret)}</div>
      </div>
    </div>
  )
}

/** The `+` of a text frame whose text is left out (Studio kit.css `.k-over`, kit.js `overflowMark`), on the
 *  selection layer over the frame's line: `rest` inside the lower right corner, `handle` clear of the corner handle
 *  of the `line` set (hand-off rd-design 4.6; addendum rd-masters-1 4.5). */
export function TextOver({ frame, mark }: { frame: Frame; mark: "rest" | "handle" }) {
  return (
    <div className="pk-text-over-box" style={place(frame)}>
      <span className="pk-text-over" data-mark={mark} aria-hidden>
        +
      </span>
    </div>
  )
}

/** The text's lines, with the caret at its place. */
function withCaret(text: string, caret: number | null): ReactNode {
  const mark = <span key="caret" className="pk-text-caret" data-caret="" />
  const at = caret === null ? -1 : Math.min(Math.max(caret, 0), text.length)
  const parts: ReactNode[] = []
  let i = 0
  text.split("\n").forEach((line, n) => {
    if (n > 0) parts.push(<br key={`br-${String(n)}`} />)
    const end = i + line.length
    if (at >= i && at <= end) {
      parts.push(
        <Fragment key={`l-${String(n)}`}>
          {line.slice(0, at - i)}
          {mark}
          {line.slice(at - i)}
        </Fragment>,
      )
    } else parts.push(<Fragment key={`l-${String(n)}`}>{line}</Fragment>)
    i = end + 1
  })
  return parts
}
