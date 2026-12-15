import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react"
import { caretAt, letterAt, placeAt } from "../TextFrame/caretAt"
import type { TextPress } from "../types"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"
import {
  clipped,
  indexAt,
  kept,
  linesOf,
  paragraphAt,
  textOf,
  typed,
  type Typed,
  type Typing,
  type TypingAt,
  wordAt,
} from "./typing"
import { onSpread } from "./useSelection"

export interface TypingDeps {
  start: DesignStart
  frames: readonly DesignFrame[]
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  selected: readonly string[]
  locked: ReadonlySet<string>
  /** A handle held (addendum rd-design-2 1.3): no key types, Esc is the drag's (it gives the size back). */
  held?: boolean
}

/** How a press on the typed-in frame's words came (rd-design-2-1 1.5): its click count (2 a double click, 3 a
 *  triple) and Shift. */
export type { TextPress } from "../types"

/** The typing of a frame (its id) at a caret and a pick's start; a start at the caret picks nothing. */
const at = (id: string, { caret, from }: TypingAt): Typing =>
  from === undefined || from === caret ? { id, caret } : { id, caret, from }

/** The inspector's Text field (`TextSection`). */
const FIELD = ".pk-insp-area"

/** A node inside the Text field. */
function inField(n: Node | null): boolean {
  const el = n instanceof Element ? n : (n?.parentElement ?? null)
  return el?.closest(FIELD) instanceof Element
}

/** The Ctrl/⌘ letter a key is (by its place on the keyboard, so any layout): `a`, `c`, `x`, `v`, else null. */
const ctrlLetter = (code: string) => /^Key([ACXV])$/.exec(code)?.[1]?.toLowerCase() ?? null

/** Typing on the page in the kit (hand-off rd-design 4.6; Designer spec rd-design 4.2; D16): Enter or a double click
 *  on one selected text frame puts the caret in at the end of its text, a frame the Text tool makes starts with it.
 *  While typed in, the spread's keys type (a character, Enter, Backspace, Delete, ← →, Home, End, Ctrl/⌘ A C X V) and
 *  nothing else hears them: no arrows moving the frame, no tool keys. Esc or a press elsewhere ends typing; the frame
 *  stays selected, empty too. The scenario's typing (`DesignStart.typing`) is live. */
export function useTyping({ start, frames, setFrames, selected, locked, held: sizing = false }: TypingDeps) {
  const [held, setTyping] = useState<Typing | null>(() => start.typing ?? null)
  // a frame taken away while typed in (Undo of its making) ends typing
  const typing = held && frames.some((f) => f.id === held.id) ? held : null
  // a drag picking words (rd-design-2-1 1.5): the button is down, no frame shows its hover line
  const [picking, setPicking] = useState(false)
  const letGo = useRef<(() => void) | null>(null)

  /** The caret into a text frame (its id), at the end of its text; a locked frame or another kind takes none. */
  const edit = (id: string) => {
    const f = frames.find((x) => x.id === id)
    if (!f || f.kind !== "text" || locked.has(id)) return false
    setTyping({ id, caret: textOf(f.lines).length })
    return true
  }

  useEffect(() => {
    const apply = (id: string, next: Typed) => {
      setFrames((all) => all.map((x) => (x.id === id ? { ...x, lines: linesOf(next.text) } : x)))
      setTyping(at(id, next))
    }
    const key = (e: KeyboardEvent) => {
      if (sizing) return
      if (e.defaultPrevented || e.altKey || !onSpread(e.target)) return
      if (e.ctrlKey || e.metaKey) {
        // Ctrl/⌘ A C X V on the typed-in words (rd-design-2-1 1.4); the frames' clipboard steps aside while typing
        const letter = ctrlLetter(e.code)
        const f = typing && letter ? frames.find((x) => x.id === typing.id) : undefined
        const next = typing && f && letter ? clipped(textOf(f.lines), typing, letter, kept.words) : null
        if (!typing || !next) return
        e.preventDefault()
        e.stopPropagation()
        kept.words = next.kept
        if (next.typed) apply(typing.id, next.typed)
        return
      }
      if (!typing) {
        // Enter puts the caret into the one selected text frame
        const [id] = selected
        const f = frames.find((x) => x.id === id)
        if (e.key !== "Enter" || selected.length !== 1 || !f || f.kind !== "text" || locked.has(f.id)) return
        e.preventDefault()
        e.stopPropagation()
        setTyping({ id: f.id, caret: textOf(f.lines).length })
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        setTyping(null)
        return
      }
      const f = frames.find((x) => x.id === typing.id)
      const next = f ? typed(textOf(f.lines), typing, e.key, e.shiftKey) : null
      if (!next) return
      e.preventDefault()
      e.stopPropagation()
      apply(typing.id, next)
    }
    window.addEventListener("keydown", key, { capture: true })
    return () => {
      window.removeEventListener("keydown", key, { capture: true })
    }
  }, [typing, frames, setFrames, selected, locked, sizing])

  // the Text field and the page take turns (rd-design-2-1 1.6): focus going into the field ends typing on the page
  // (the frame stays selected); `Insert`'s buttons take no focus, so they end nothing
  useEffect(() => {
    const into = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.closest(FIELD)) setTyping(null)
    }
    window.addEventListener("focusin", into, { capture: true })
    return () => {
      window.removeEventListener("focusin", into, { capture: true })
    }
  }, [])

  // typing starting on the page takes the browser's selection (and the focus) out of the field
  const typingId = typing?.id ?? null
  useEffect(() => {
    if (typingId === null) return
    const sel = window.getSelection()
    if (sel && inField(sel.anchorNode)) sel.removeAllRanges()
    const active = document.activeElement
    if (active instanceof HTMLElement && active.closest(FIELD)) active.blur()
  }, [typingId])

  // a drag cut short by the page going away lets go of its listeners
  useEffect(
    () => () => {
      letGo.current?.()
    },
    [],
  )

  /** A press on the table while typed in (a frame's id, null for the paper or the table): elsewhere ends typing. */
  const press = (id: string | null) => {
    if (typing && typing.id !== id) setTyping(null)
  }

  /** A press on the typed-in frame's words (client px, the table; addendum rd-design-2 1.4, rd-design-2-1 1.5). A
   *  click: the caret at the nearest gap of the nearest line, the pick goes; with Shift the pick runs from the caret
   *  (or the pick's start) to there. Then a drag picks from the press to the pointer until the button is let go. A
   *  double click picks the word under it (a part whole), a triple click the paragraph; on a space, a mark or past a
   *  line's end a double click does what a click does. A move after a double or triple click's press changes
   *  nothing. */
  const click = (id: string, x: number, y: number, table: Element, how: TextPress = { count: 1, shift: false }) => {
    const f = frames.find((v) => v.id === id)
    const box = table.querySelector(`[data-text-id="${CSS.escape(id)}"] .pk-text-frame-box`)
    if (!f || !box || typing?.id !== id) return
    letGo.current?.()
    const text = textOf(f.lines)
    const caret = caretAt(box, text, f.values, x, y)
    if (how.count >= 3) {
      setTyping(at(id, paragraphAt(text, caret, (f.textStyle ?? "title") === "title")))
      return
    }
    if (how.count === 2) {
      const s = letterAt(box, x, y)
      const i = s === null ? null : indexAt(text, s, f.values)
      const word = i === null ? null : wordAt(text, i)
      setTyping(at(id, word ?? { caret }))
      return
    }
    const from = how.shift ? (typing.from ?? typing.caret) : caret
    setTyping(at(id, { caret, from }))
    const move = (e: PointerEvent) => {
      setTyping(at(id, { caret: placeAt(box, text, f.values, e.clientX, e.clientY), from }))
    }
    const up = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      letGo.current = null
      setPicking(false)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    letGo.current = up
    setPicking(true)
  }

  return { typing, setTyping, edit, press, click, picking }
}
