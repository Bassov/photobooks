import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef } from "react"
import { place } from "../../design/demo/place"
import type { Frame } from "../demo/layouts"
import "./SpreadPaper.css"

export interface PaperTextProps {
  /** The frame's box: fractions of the spread (or of its turned box). */
  frame: Frame
  /** Its lines, as the frame breaks them; only whole lines are drawn. */
  lines: readonly string[]
  /** `title` (the serif 2.2cqw), `body` (0.92cqw, lines that wrap) or `caption` (the engine's caption, 0.8cqw). */
  textStyle: "title" | "body" | "caption"
  /** Its alignment; left when not named. */
  align?: "left" | "center" | "right"
  /** Empty and not typed in (Design draws its edge and word: `data-empty`). */
  empty?: boolean
  /** The whole lines a Title shows (Designer spec rd-design-2 1.4: counted from the frame's millimetres); two when
   *  not named. Body and Caption show what their box holds. */
  fit?: number
  /** Whether text is left out, told when it changes (measured after layout and once the fonts are in). */
  onOver?: (over: boolean) => void
  /** Each measure: the box and its lines' element (Design counts the lines left out). */
  onMeasure?: (box: HTMLElement, inner: Element) => void
  /** Measured again when it changes (what the lines show besides their text: the caret, live parts' values). */
  watch?: string
  /** What the lines show; the lines, broken where they break, when left out. */
  children?: ReactNode
  /** What the box holds after the lines (Design's ground under picked words, addendum rd-design-2-1 1.2): the box gets
   *  `data-pick`; the lines stay its first child. */
  after?: ReactNode
  /** The frame's id on the type (`data-text-id`): a click on the typed-in frame finds its words by it (D28). */
  textId?: string
}

/** A text frame's type on the paper (Designer spec rd-demo-1 3 `PaperText`, 4.4; Studio kit.css `.k-btext`,
 *  `.is-body`): the display part of Design's `TextFrame`, drawn also in the whole book's cell and in Arrange. Whole
 *  lines only; on a paper under 560 px the Title is set larger and scaled down so its lines break as on the spread. */
export function PaperText({
  frame,
  lines,
  textStyle,
  align,
  empty = false,
  fit,
  onOver,
  onMeasure,
  watch = "",
  children,
  after,
  textId,
}: PaperTextProps) {
  const box = useRef<HTMLDivElement>(null)
  const told = useRef<boolean | null>(null)
  // the latest callbacks, so a host's new closure each render measures nothing again
  const calls = useRef({ onOver, onMeasure })
  useLayoutEffect(() => {
    calls.current = { onOver, onMeasure }
  })
  const text = lines.join("\n")
  useLayoutEffect(() => {
    const el = box.current
    const inner = el?.firstElementChild
    if (!el || !inner) return
    const measure = () => {
      const over = el.scrollHeight > el.clientHeight + 1 || inner.scrollHeight > inner.clientHeight + 1
      calls.current.onMeasure?.(el, inner)
      if (told.current === over) return
      told.current = over
      calls.current.onOver?.(over)
    }
    measure()
    let live = true
    void document.fonts.ready.then(() => {
      if (live) measure()
    })
    return () => {
      live = false
    }
  }, [text, textStyle, align, frame.w, frame.h, fit, watch])
  // gone from the paper (another spread shown): its text is no longer left out there
  useEffect(
    () => () => {
      if (told.current) calls.current.onOver?.(false)
      told.current = null
    },
    [],
  )
  return (
    <div
      className="pk-text-frame"
      data-style={textStyle}
      data-align={align && align !== "left" ? align : undefined}
      data-empty={empty ? "" : undefined}
      data-text-id={textId}
      style={place(frame)}
    >
      <div ref={box} className="pk-text-frame-box" data-pick={after == null ? undefined : ""}>
        {/* the lines: the box's first child, clipped at `--pk-lines` (D28 reads its bottom) */}
        <div style={fit === undefined ? undefined : ({ "--pk-lines": fit } as CSSProperties)}>
          {children ?? broken(lines)}
        </div>
        {after}
      </div>
    </div>
  )
}

/** Lines with a line break between each two. */
function broken(lines: readonly string[]): ReactNode[] {
  return lines.flatMap((line, n) => (n > 0 ? [<br key={`br-${String(n)}`} />, line] : [line]))
}
