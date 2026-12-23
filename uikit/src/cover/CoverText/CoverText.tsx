import { type ClipboardEvent, Fragment, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import { type CoverTextState, oneLine, PLACES, type TextPlace } from "../types"
import "./CoverText.css"

/** The Cover bar's designs and colours: a pick there does not end the typing (here and in the spine's field). */
export const BAR_PICKS = ".pk-coverbar-design, .pk-coverbar-swatch"

export interface CoverTextProps extends CoverTextState {
  place: TextPlace
  /** The text the place shows: the cover's, or the draft while it is typed. */
  text: string
  /** *Type only*'s title set in lines (the engine's `setTitle` of the text, or of the empty words). */
  lines?: readonly string[]
  /** The text's last letters picked when the place starts typed (a scenario's still), the caret at their start. */
  defaultPicked?: number
  onKeep: () => void
  onRestore: () => void
}

type Sel = { start: number; end: number; caret: number }

const selOf = (el: HTMLInputElement): Sel => {
  const start = el.selectionStart ?? el.value.length
  const end = el.selectionEnd ?? start
  return { start, end, caret: el.selectionDirection === "backward" ? start : end }
}

/** A piece of the text from `at`, with the selection's tint and the caret where they fall in it. */
function Piece({ text, at, sel, caretHere }: { text: string; at: number; sel: Sel | null; caretHere: boolean }) {
  if (!sel) return <>{text}</>
  const cut = (i: number) => Math.min(text.length, Math.max(0, i - at))
  const [a, b, c] = [cut(sel.start), cut(sel.end), cut(sel.caret)]
  const parts: ReactNode[] = []
  const push = (from: number, to: number, picked: boolean) => {
    if (to <= from) return
    const s = text.slice(from, to)
    parts.push(
      picked ? (
        <span key={`s${String(from)}`} className="pk-covertext-sel">
          {s}
        </span>
      ) : (
        s
      ),
    )
  }
  const stops = [0, a, b, text.length]
  for (let i = 0; i < 3; i++) {
    const from = stops[i] ?? 0
    const to = stops[i + 1] ?? 0
    if (caretHere && c >= from && c < to) {
      push(from, c, i === 1)
      parts.push(<span key="caret" className="pk-covertext-caret" aria-hidden="true" />)
      push(c, to, i === 1)
    } else push(from, to, i === 1)
  }
  if (caretHere && c === text.length) parts.push(<span key="caret" className="pk-covertext-caret" aria-hidden="true" />)
  return <>{parts}</>
}

/** A text place of the cover (spec rd-cover 3 `CoverText`; Studio kit.css `.k-covertext`, `.is-hover`, `.is-edit`,
 *  `.is-ph`, `.k-caret`; rd-cover-2 `.is-light`, `.is-focus`): the type alone at rest; under the pointer a 1 px line
 *  in the text's colour at 60 %, 7 px and 12 px out; typed, the 2 px box 9 px and 14 px out (ink, or `--on-ink` on a
 *  dark ground) and a caret in the text's colour; empty, the place's words at 55 %. At rest it is a button named by
 *  its place and text: a click, Enter or F2 starts typing. The keys go to a hidden field inside it; the place draws
 *  the text with its own caret. Enter or a click elsewhere keeps the text, Esc brings the old one back. */
export function CoverText({
  place,
  text,
  lines,
  typing,
  light,
  defaultHover = false,
  defaultPicked = 0,
  onBegin,
  onDraft,
  onKeep,
  onRestore,
}: CoverTextProps) {
  const root = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  const [hover, setHover] = useState(defaultHover)
  const [sel, setSel] = useState<Sel | null>(null)
  const { name, empty } = PLACES[place]

  // a scenario's hover stands until the real pointer moves: then it is where the pointer is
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

  // a design or a colour picked in the Cover bar while typing leaves the typing standing (rd-cover-2 4.10.3): the
  // press on the bar takes the focus for a moment, then the field has it back
  const stay = useRef(false)
  useEffect(() => {
    if (!typing) return
    const onDown = (e: PointerEvent) => {
      stay.current = e.target instanceof Element && e.target.closest(BAR_PICKS) !== null
    }
    document.addEventListener("pointerdown", onDown, true)
    return () => {
      document.removeEventListener("pointerdown", onDown, true)
    }
  }, [typing])
  const onBlur = () => {
    if (!stay.current) {
      finish(true, false)
      return
    }
    stay.current = false
    const back = () => {
      setTimeout(() => input.current?.focus())
    }
    window.addEventListener("pointerup", back, { once: true, capture: true })
  }

  // the start's pick holds for the place typed at mount only: it goes once the place is not typed (kept under
  // StrictMode's second effect)
  const pick = useRef(defaultPicked)

  // typing starts: the field takes the keys with the caret at the end (or the start's words picked, the caret before)
  useLayoutEffect(() => {
    const el = input.current
    const picked = pick.current
    if (!typing || !el) {
      pick.current = 0
      setSel(null)
      return
    }
    done.current = false
    el.focus()
    const end = el.value.length
    const from = Math.max(0, end - picked)
    el.setSelectionRange(from, end, "backward")
    setSel(selOf(el))
  }, [typing])

  const finish = (keep: boolean, refocus: boolean) => {
    if (done.current) return
    done.current = true
    if (keep) onKeep()
    else onRestore()
    if (refocus) root.current?.focus()
  }
  const onFieldKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      finish(true, true)
    } else if (e.key === "Escape") {
      e.stopPropagation()
      finish(false, true)
    }
  }
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget
    e.preventDefault()
    el.setRangeText(oneLine(e.clipboardData.getData("text/plain")), el.selectionStart ?? 0, el.selectionEnd ?? 0, "end")
    onDraft(el.value)
    setSel(selOf(el))
  }
  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (typing || e.target !== e.currentTarget) return
    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault()
      onBegin()
    }
  }

  const shownSel = typing ? sel : null
  let body: ReactNode
  if (text === "") {
    const words = lines && lines.length > 0 ? lines : [empty]
    body = (
      <>
        {shownSel ? <span className="pk-covertext-caret" aria-hidden="true" /> : null}
        <span className="pk-covertext-empty">
          {lines
            ? words.map((l, i) => (
                <Fragment key={i}>
                  {i > 0 ? " " : null}
                  <span className="pk-covertext-line">{l}</span>
                </Fragment>
              ))
            : empty}
        </span>
      </>
    )
  } else if (lines && lines.length > 0) {
    // the caret in the line that holds it: lines are the text's words, one space between
    let at = 0
    let placed = false
    body = lines.map((line, i) => {
      const here = !placed && shownSel !== null && shownSel.caret <= at + line.length
      if (here) placed = true
      const piece = <Piece text={line} at={at} sel={shownSel} caretHere={here} />
      at += line.length + 1
      // a space between the lines (it draws nothing between blocks): the place's words read as its name has them
      return (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          <span className="pk-covertext-line">{piece}</span>
        </Fragment>
      )
    })
  } else body = <Piece text={text} at={0} sel={shownSel} caretHere />

  return (
    <span
      ref={root}
      className="pk-covertext"
      data-place={place}
      data-state={typing ? "typed" : hover ? "hover" : "rest"}
      data-tone={light ? "light" : "ink"}
      data-empty={text === "" ? "" : undefined}
      role={typing ? undefined : "button"}
      tabIndex={typing ? -1 : 0}
      aria-label={typing ? undefined : `${name}: ${text || empty}`}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      // while typed, a press on the text keeps the field's focus (no blur, so no keep)
      onPointerDown={typing ? (e) => e.preventDefault() : undefined}
      onClick={typing ? undefined : onBegin}
      onKeyDown={onKey}
    >
      {body}
      {typing ? (
        <input
          ref={input}
          className="pk-covertext-field"
          aria-label={name}
          defaultValue={text}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            onDraft(e.currentTarget.value)
            setSel(selOf(e.currentTarget))
          }}
          onSelect={(e) => setSel(selOf(e.currentTarget))}
          onKeyDown={onFieldKey}
          onPaste={onPaste}
          onBlur={onBlur}
        />
      ) : null}
      {typing || hover ? <i className="pk-covertext-box" aria-hidden="true" /> : null}
    </span>
  )
}
