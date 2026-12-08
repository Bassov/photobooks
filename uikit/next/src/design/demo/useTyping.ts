import { type Dispatch, type SetStateAction, useEffect, useState } from "react"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"
import { linesOf, textOf, typed, type Typing } from "./typing"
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

/** Typing on the page in the kit (hand-off rd-design 4.6; Designer spec rd-design 4.2; D16): Enter or a double click
 *  on one selected text frame puts the caret in at the end of its text, a frame the Text tool makes starts with it.
 *  While typed in, the spread's keys type (a character, Enter, Backspace, Delete, ← →, Home, End) and nothing else
 *  hears them: no arrows moving the frame, no tool keys. Esc or a press elsewhere ends typing; the frame stays
 *  selected, empty too. The scenario's typing (`DesignStart.typing`) is live. */
export function useTyping({ start, frames, setFrames, selected, locked, held: sizing = false }: TypingDeps) {
  const [held, setTyping] = useState<Typing | null>(() => start.typing ?? null)
  // a frame taken away while typed in (Undo of its making) ends typing
  const typing = held && frames.some((f) => f.id === held.id) ? held : null

  /** The caret into a text frame (its id), at the end of its text; a locked frame or another kind takes none. */
  const edit = (id: string) => {
    const f = frames.find((x) => x.id === id)
    if (!f || f.kind !== "text" || locked.has(id)) return false
    setTyping({ id, caret: textOf(f.lines).length })
    return true
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (sizing) return
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !onSpread(e.target)) return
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
      const next = f ? typed(textOf(f.lines), typing.caret, e.key) : null
      if (!next) return
      e.preventDefault()
      e.stopPropagation()
      setFrames((all) => all.map((x) => (x.id === typing.id ? { ...x, lines: linesOf(next.text) } : x)))
      setTyping({ id: typing.id, caret: next.caret })
    }
    window.addEventListener("keydown", key, { capture: true })
    return () => {
      window.removeEventListener("keydown", key, { capture: true })
    }
  }, [typing, frames, setFrames, selected, locked, sizing])

  /** A press on the table while typed in (a frame's id, null for the paper or the table): elsewhere ends typing. */
  const press = (id: string | null) => {
    if (typing && typing.id !== id) setTyping(null)
  }

  return { typing, setTyping, edit, press }
}
