import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react"
import type { Frame } from "../types"
import "./CaptionField.css"

const pct = (f: number) => `${(f * 100).toFixed(3)}%`
const PLACEHOLDER = "Add a caption"
/** The padding at both ends (8 + 8). */
const PADDING = 16
/** The Studio draws the caret in the text (kit.css `.k-caret`: max(0.06 em, 1.5 px) wide, −0.03 em each side), so
 *  its field is that much wider than its text: 1.5 − 0.78 px at 13 px. */
const CARET = 1.5 - 0.06 * 13

export interface CaptionFieldProps {
  /** The selected photo's frame: the field stands under it. */
  frame: Frame
  /** What the field holds as it opens (the caption, or a scenario's draft). */
  value: string
  /** The field closes: the text kept (Enter, a click elsewhere), or `null` (Esc: the old caption stays). */
  onDone: (text: string | null) => void
  /** Each letter as typed (the field's text so far), before it closes. */
  onDraft?: ((text: string) => void) | undefined
  /** The field does not fit under the photo on the paper. */
  onNoRoom: () => void
}

/** A caption typed in place (spec rd-book 3 `CaptionField`, hand-off 4.5; Studio editor.css
 *  `.pb-caption.is-editing`, `03f`): 9 px under the photo, its first letter under the photo's left edge, 13 px in
 *  the interface face whatever the zoom. It grows with its text up to the photo's width + 16, then scrolls inside
 *  on one line (spec 4.5). Enter or a click elsewhere keeps it, Esc leaves the old one. Stands in the paper's box. */
export function CaptionField({ frame, value, onDone, onDraft, onNoRoom }: CaptionFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const twin = useRef<HTMLSpanElement>(null)
  const done = useRef(false)
  const opened = useRef(false)
  const [text, setText] = useState(value)
  const [width, setWidth] = useState<number | null>(null)

  // the field as wide as its text (its twin's, to the fraction of a pixel), the padding and the caret; again
  // when the twin changes size (the text, or the face arriving after the field opened)
  useLayoutEffect(() => {
    const t = twin.current
    if (!t) return
    const measure = () => setWidth(t.getBoundingClientRect().width + PADDING + CARET)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(t)
    return () => ro.disconnect()
  }, [])

  // the field opens once per mount: the first measure decides whether it fits, then it takes focus
  useLayoutEffect(() => {
    const el = input.current
    const paper = el?.parentElement
    if (opened.current || !el || !paper) return
    opened.current = true
    if (el.offsetTop + el.offsetHeight > paper.clientHeight) {
      done.current = true
      onNoRoom()
      return
    }
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [onNoRoom])

  const finish = (text: string | null) => {
    if (done.current) return
    done.current = true
    onDone(text)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") finish(e.currentTarget.value)
    else if (e.key === "Escape") {
      // the field answers Esc itself: the photo stays selected
      e.stopPropagation()
      finish(null)
    }
  }

  return (
    <>
      <span ref={twin} className="pk-capfield-twin" aria-hidden="true">
        {text || PLACEHOLDER}
      </span>
      <input
        ref={input}
        className="pk-capfield"
        aria-label="Caption"
        placeholder={PLACEHOLDER}
        defaultValue={value}
        spellCheck={false}
        onInput={(e) => {
          setText(e.currentTarget.value)
          onDraft?.(e.currentTarget.value)
        }}
        onKeyDown={onKey}
        onBlur={(e) => finish(e.currentTarget.value)}
        style={{
          left: `calc(${pct(frame.x)} - 8px)`,
          top: `calc(${pct(frame.y + frame.h)} + 9px)`,
          width: width ?? undefined,
          maxWidth: `calc(${pct(frame.w)} + 16px)`,
        }}
      />
    </>
  )
}
