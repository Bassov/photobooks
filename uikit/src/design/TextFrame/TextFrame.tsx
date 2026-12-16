import { useEffect, useRef } from "react"
import { place } from "../../book/place"
import { PaperText } from "../../book/SpreadPaper/PaperText"
import type { Frame } from "../../book/types"
import { DEFAULT_SPREAD_MM, type SpreadMm } from "../types"
import { type PartValues, pickOf } from "../typing"
import { setHidden } from "./hidden"
import { caretLines, TextMarks } from "./TextMarks"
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
 *  2.2cqw × 1.2, the spread `spreadMm` wide (560 mm by default); never under one. Counted from millimetres, so the
 *  same at every zoom. */
export function titleLines(hMm: number, spreadMm: SpreadMm = DEFAULT_SPREAD_MM): number {
  return Math.max(1, Math.floor(((hMm / spreadMm.w) * 100 - 0.7) / 2.64 + 0.001))
}

export interface TextFrameProps {
  /** The frame's box: fractions of the spread (or of its turned box). */
  frame: Frame
  /** Its lines; none for an empty frame. A live part is one character (`design/typing.ts`), shown as what it says. */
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
  /** The spread's size in millimetres (KD's rule: a part that measures in millimetres takes it by prop). */
  spreadMm?: SpreadMm
}

/** A text frame on the page in Design (Designer spec rd-design 3 `TextFrame`; hand-off rd-design 4.6; Studio kit.css
 *  `.k-btext`, `.is-body`, `.is-void`, `.k-caret`): the type alone, whole lines only; the caret while typed in;
 *  empty and not typed in, the empty frame's edge and the word `Text`. Lines, handles and the `+` (`TextOver`) are
 *  the selection layer's. */
export function TextFrame({
  frame,
  lines = [],
  textStyle = "title",
  caret = null,
  from,
  onOver,
  of,
  spreadMm = DEFAULT_SPREAD_MM,
}: TextFrameProps) {
  const empty = lines.every((l) => l === "")
  const text = lines.join("\n")
  const id = of?.id
  const values = of?.values
  const fit = textStyle === "title" && of?.h !== undefined ? titleLines(of.h * spreadMm.h, spreadMm) : undefined
  const pick = caret === null ? null : pickOf(from === undefined ? { caret } : { caret, from })
  // the type's box, as the paper measured it: the marks read it
  const box = useRef<HTMLElement | null>(null)
  useEffect(
    () => () => {
      if (id !== undefined) setHidden(id, 0)
    },
    [id],
  )
  // the paper's type (`PaperText`) with what Design adds: the caret, live parts said, the empty frame's edge and word;
  // the caret, the picked ground and the lines left out are `TextMarks`'
  return (
    <>
      <PaperText
        frame={frame}
        lines={lines}
        textStyle={textStyle}
        {...(of?.align === undefined ? {} : { align: of.align })}
        empty={empty && caret === null}
        {...(fit === undefined ? {} : { fit })}
        {...(id === undefined ? {} : { textId: id })}
        {...(onOver === undefined ? {} : { onOver })}
        onMeasure={(el) => {
          box.current = el
        }}
        watch={`${String(caret)} ${String(pick?.[0] ?? "")}-${String(pick?.[1] ?? "")} ${id ?? ""} ${JSON.stringify(values ?? null)}`}
      >
        {caretLines(text, caret, values)}
      </PaperText>
      <TextMarks
        measure={() => box.current}
        at={caret}
        {...(from === undefined ? {} : { from })}
        text={text}
        {...(values === undefined ? {} : { values })}
        textStyle={textStyle}
        watch={`${String(frame.w)} ${String(frame.h)} ${String(fit)} ${of?.align ?? ""} ${id ?? ""}`}
        {...(id === undefined
          ? {}
          : {
              onHidden: (n: number) => {
                setHidden(id, n)
              },
            })}
      />
    </>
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
