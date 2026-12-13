import { Fragment, type ReactNode, useEffect, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import { PaperText } from "../../book/SpreadPaper/PaperText"
import { place } from "../demo/place"
import { SPREAD_MM } from "../demo/spreads"
import { PASS, type PartValues, pickOf, shownAt, shownText } from "../demo/typing"
import { setHidden } from "./hidden"
import { type PickRow, pickRows } from "./pickRows"
import "./TextFrame.css"

/** What a text frame of the demo adds to its box (D17): its id (the inspector reads its lines left out), its
 *  alignment, what its live parts say. */
export interface TextFrameOf {
  id: string
  align?: "left" | "center" | "right"
  values?: PartValues
  /** Its height, a fraction of the spread's 210 mm (Design passes its frame): a Title shows the whole lines it
   *  holds. Left out, a Title shows two lines, as the book's paper does. */
  h?: number
}

/** The whole lines a Title frame `hMm` high shows (Designer spec rd-design-2 1.4): its padding 2 × 0.35cqw, its line
 *  2.2cqw × 1.2, the spread 560 mm wide; never under one. Counted from millimetres, so the same at every zoom. */
export function titleLines(hMm: number): number {
  return Math.max(1, Math.floor(((hMm / SPREAD_MM.w) * 100 - 0.7) / 2.64 + 0.001))
}

export interface TextFrameProps {
  /** The frame's box: fractions of the spread (or of its turned box). */
  frame: Frame
  /** Its lines; none for an empty frame. A live part is one character (`demo/typing.ts`), shown as what it says. */
  lines?: readonly string[]
  /** `title` (the serif 2.2cqw), `body` (0.92cqw, lines that wrap) or `caption` (the engine's caption, 0.8cqw). */
  textStyle?: "title" | "body" | "caption"
  /** Typed in: where the caret stands in the text (lines joined by line breaks); null at rest. */
  caret?: number | null
  /** Typed in with words picked: where the pick began (addendum rd-design-2-1 1.1); the ground lies under them. */
  from?: number
  /** Whether text is left out (measured after layout and as it changes): the selection layer draws the `+`. */
  onOver?: (over: boolean) => void
  /** The demo's frame (D17): its id, alignment and live parts' values. */
  of?: TextFrameOf
}

/** A text frame on the page in Design (Designer spec rd-design 3 `TextFrame`; hand-off rd-design 4.6; Studio kit.css
 *  `.k-btext`, `.is-body`, `.is-void`, `.k-caret`): the type alone, whole lines only; the caret while typed in;
 *  empty and not typed in, the empty frame's edge and the word `Text`. Lines, handles and the `+` (`TextOver`) are
 *  the selection layer's. */
export function TextFrame({ frame, lines = [], textStyle = "title", caret = null, from, onOver, of }: TextFrameProps) {
  const empty = lines.every((l) => l === "")
  const text = lines.join("\n")
  const id = of?.id
  const values = of?.values
  const fit = textStyle === "title" && of?.h !== undefined ? titleLines(of.h * SPREAD_MM.h) : undefined
  const pick = caret === null ? null : pickOf(from === undefined ? { caret } : { caret, from })
  // the picked words' ground (addendum rd-design-2-1 1.2), measured with the type
  const [rows, setRows] = useState<readonly PickRow[]>(NO_ROWS)
  const ground = (el: HTMLElement, inner: Element) => {
    const next = pick
      ? pickRows(el, inner, shownAt(text, pick[0], values), shownAt(text, pick[1], values), entersOf(text, values, textStyle))
      : NO_ROWS
    setRows((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
  }
  useEffect(
    () => () => {
      if (id !== undefined) setHidden(id, 0)
    },
    [id],
  )
  // the paper's type (`PaperText`) with what Design adds: the caret, live parts said, the empty frame's edge and word
  return (
    <PaperText
      frame={frame}
      lines={lines}
      textStyle={textStyle}
      align={of?.align}
      empty={empty && caret === null}
      fit={fit}
      textId={id}
      onOver={onOver}
      onMeasure={(el, inner) => {
        if (id !== undefined) setHidden(id, hiddenLines(el, inner))
        ground(el, inner)
      }}
      watch={`${String(caret)} ${String(pick?.[0] ?? "")}-${String(pick?.[1] ?? "")} ${id ?? ""} ${JSON.stringify(values ?? null)}`}
      after={
        pick && rows.length > 0
          ? rows.map((r) => (
              <i
                key={`${String(r.left)} ${String(r.top)}`}
                className="pk-text-pick"
                aria-hidden
                style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
              />
            ))
          : undefined
      }
    >
      {withCaret(text, caret, values)}
    </PaperText>
  )
}

const NO_ROWS: readonly PickRow[] = []

/** The shown offsets of the line breaks a pick draws a piece for (addendum rd-design-2-1 1.2): every Enter of the
 *  text in Body and Caption; in a Title (set in its sample lines) only an Enter on an empty line. */
function entersOf(text: string, values: PartValues | undefined, textStyle: string): ReadonlySet<number> {
  const shown = shownText(text, values)
  const out = new Set<number>()
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) !== "\n") continue
    const s = shownAt(text, i, values)
    if (shown.charAt(s) !== "\n") continue
    if (textStyle !== "title" || s === 0 || shown.charAt(s - 1) === "\n") out.add(s)
  }
  return out
}

/** The lines left out: all the text's lines less those that show whole in the box (and, for the title, its two). */
function hiddenLines(el: HTMLElement, inner: Element): number {
  const lh = parseFloat(getComputedStyle(inner).lineHeight)
  if (!(lh > 0) || inner.scrollHeight === 0) return 0
  const cs = getComputedStyle(el)
  const room = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
  const all = Math.round(inner.scrollHeight / lh)
  const shown = Math.min(Math.floor((inner.clientHeight + 0.5) / lh), Math.floor((room + 0.5) / lh))
  return Math.max(0, all - Math.max(shown, 0))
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

/** The text's lines as the page shows them (live parts said), with the caret at its place. */
function withCaret(text: string, caret: number | null, values: PartValues | undefined): ReactNode {
  const at = caret === null ? -1 : Math.min(Math.max(caret, 0), text.length)
  const marked = at < 0 ? text : text.slice(0, at) + PASS + text.slice(at)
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
