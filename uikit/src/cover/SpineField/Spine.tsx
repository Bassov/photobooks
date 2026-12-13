import { type CSSProperties, type KeyboardEvent, useEffect, useRef, useState } from "react"
import { PLACES } from "../demo/text"
import { SpineField } from "./SpineField"

/** The Cover screen's spine as a place to type (C6): its state and what it does. */
export interface SpinePlace {
  /** The spine's text is being typed: the field, the 2 px line, the draft on the spine. */
  typing: boolean
  /** The spine is dark (`lightOn` of the cover's colour): the typed line is the pair (rd-cover-2 4.10.1). */
  light: boolean
  /** The spine starts under the pointer (a scenario's still); the real pointer takes over. */
  defaultHover?: boolean
  onBegin: () => void
  onDraft: (text: string) => void
  /** The field closed: the text kept, or `null` (Esc: the old text stays). */
  onDone: (text: string | null) => void
}

export interface SpineProps {
  place: SpinePlace
  /** The text the spine shows: its own, the title it follows, or the draft. */
  text: string
  /** The cover's ink (the type and the line under the pointer). */
  ink: string
  /** The type's size and face (spec 4.1, the Title font). */
  type: CSSProperties
  /** The front's left edge from the spine's, its width; the cover's height (the field's place). */
  front: { left: number; width: number }
  height: number
}

/** The spine as a text place (spec rd-cover 3 `Spine selected`, 4.4; rd-cover-2 3, 4.10.2; Studio kit.css
 *  `.k-spinesel`, `.is-light`): the whole spine is the place. Under the pointer a 1 px line just inside its edge in
 *  the cover's ink at 60 %; typed, 2 px of ink around it (with 2 px of `--on-ink` just inside on a dark spine) while
 *  its field stands over the front; the keyboard's ring ink on any colour. At rest it is a button named by its text:
 *  a click, Enter or F2 starts typing. Text longer than the spine is cut 5 % above its lower edge. */
export function Spine({ place, text, ink, type, front, height }: SpineProps) {
  const { typing, light, defaultHover = false, onBegin, onDraft, onDone } = place
  const root = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState(defaultHover)
  // Enter or Esc in the field: the spine has the focus back once the field has gone
  const refocus = useRef(false)

  useEffect(() => {
    if (!defaultHover) return
    const onMove = (e: PointerEvent) => {
      setHover(e.target instanceof Node && root.current?.contains(e.target) === true)
    }
    document.addEventListener("pointermove", onMove, { once: true, capture: true })
    return () => {
      document.removeEventListener("pointermove", onMove, true)
    }
  }, [defaultHover])

  useEffect(() => {
    if (typing || !refocus.current) return
    refocus.current = false
    root.current?.focus()
  }, [typing])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (typing || e.target !== e.currentTarget) return
    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault()
      onBegin()
    }
  }
  const { name, empty } = PLACES.spine
  return (
    <>
      <div
        ref={root}
        className="pk-spine"
        data-state={typing ? "typed" : hover ? "hover" : "rest"}
        data-tone={light ? "light" : "ink"}
        role={typing ? undefined : "button"}
        tabIndex={typing ? -1 : 0}
        aria-label={typing ? undefined : `${name}: ${text || empty}`}
        style={{ color: ink }}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        // while typed, a press on the spine keeps the field's focus (no blur, so no keep)
        onMouseDown={typing ? (e) => e.preventDefault() : undefined}
        onClick={typing ? undefined : onBegin}
        onKeyDown={onKey}
      >
        <div className="pk-coverset-spinetext" style={type}>
          {text}
        </div>
        {typing || hover ? <i className="pk-spine-mark" aria-hidden="true" /> : null}
      </div>
      {typing ? (
        <SpineField
          value={text}
          front={front}
          height={height}
          onDraft={onDraft}
          onDone={(kept, byKey) => {
            refocus.current = byKey
            onDone(kept)
          }}
        />
      ) : null}
    </>
  )
}
