import { type FormEvent, type KeyboardEvent, useEffect, useLayoutEffect, useRef } from "react"
import { CaptionField } from "../../book/CaptionField/CaptionField"
import { BAR_PICKS } from "../CoverText/CoverText"
import { type CoverTextState, PLACES } from "../types"
import "./SpineField.css"

/** rd-book's field stands 8 px left of its frame and 9 px under it: its box is put 16 px right of the front's left
 *  edge and 13 px under the cover's top, so the field's left edge is 8 px inside the front, its top 22 px under the
 *  cover's top, and it grows up to the front's width − 16. */
const IN = 16
const DOWN = 22 - 9
/** The frame the field stands under: the whole box, no height. */
const FRAME = { x: 0, y: 0, w: 1, h: 0 }

export interface SpineFieldProps {
  /** What the field holds as it opens: the spine's text or a scenario's draft. */
  value: string
  /** The front's left edge from the spine's left edge, its width; the cover's height. */
  front: { left: number; width: number }
  height: number
  /** Each letter as typed: the spine shows it at once. */
  onDraft: CoverTextState["onDraft"]
  /** The field closes: the text kept (Enter, a click elsewhere) or `null` (Esc); `byKey` when Enter or Esc closed it. */
  onDone: (text: string | null, byKey: boolean) => void
}

/** The spine's text typed (spec rd-cover 3 `SpineField`; Studio kit.css `.k-spinefld`; hand-off rd-cover 4.4): rd-book's
 *  `CaptionField` as it is, 13 / 1.35 in the interface face, ink on `--page`, 25.55 tall, standing over the front's
 *  top left. A design or a colour picked in the Cover bar while it is open leaves it open (rd-cover-2 4.10.3). */
export function SpineField({ value, front, height, onDraft, onDone }: SpineFieldProps) {
  const box = useRef<HTMLDivElement>(null)
  const byKey = useRef(false)

  // the caption field names itself `Caption`; here it is the spine's (its words for an empty field are a caption's,
  // so an empty spine's field shows none)
  useLayoutEffect(() => {
    const input = box.current?.querySelector("input")
    input?.setAttribute("aria-label", PLACES.spine.name)
    input?.setAttribute("placeholder", "")
  }, [])

  // a press on the bar's designs and colours takes the focus for a moment: the field does not see that blur (it would
  // keep and close) and has the focus back as the press ends
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onOut = (e: FocusEvent) => {
      const to = e.relatedTarget
      if (!(to instanceof Element) || to.closest(BAR_PICKS) === null) return
      e.stopPropagation()
      const back = () => {
        setTimeout(() => el.querySelector("input")?.focus())
      }
      window.addEventListener("pointerup", back, { once: true, capture: true })
    }
    el.addEventListener("focusout", onOut, true)
    return () => {
      el.removeEventListener("focusout", onOut, true)
    }
  }, [])

  const onInput = (e: FormEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLInputElement) onDraft(e.target.value)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    byKey.current = e.key === "Enter" || e.key === "Escape"
  }
  return (
    <div
      ref={box}
      className="pk-spinefield"
      style={{ left: front.left + IN, top: DOWN, width: front.width - 2 * IN, height: height - DOWN }}
      onInput={onInput}
      onKeyDownCapture={onKey}
    >
      <CaptionField
        frame={FRAME}
        value={value}
        onDone={(text) => {
          onDone(text, byKey.current)
        }}
        onNoRoom={() => {
          onDone(null, false)
        }}
      />
    </div>
  )
}
