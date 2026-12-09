import { useEffect, useState } from "react"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { type History, redoStep, redone, sampleHistory, type Step, undoStep, undone, withStep } from "../../frame/demo/state"
import { type Cover, type CoverPhotoShot, spineText, titleColour, withPhotoShot } from "./cover"
import { type FontChange, withFont } from "./fonts"
import { lightOn } from "./tone"

/* The text places of the cover (Designer spec rd-cover 3 `CoverText`, 4.4, 4.8; rd-cover-2 4.10.1, 4.10.2; Studio
   hand-off rd-cover 4.4): the front's title and the back's text, typed in place. The text being typed is a draft
   the faces draw at once; Enter or a click elsewhere keeps it, Esc brings the old one back; a kept change is one
   step of the top bar's Undo. The spine (C6) is typed in its field beside the cover, the same way. */

/** A text place the Cover screen types in place. */
export type TextPlace = "title" | "back"

/** A place whose text is typed: the two in place and the spine's (C6, in its field). */
export type TypedPlace = TextPlace | "spine"

/** Per place: its name (`Back text: For Mum…`, spec 4.8), the words of an empty place, the step a change makes. An
 *  empty spine draws nothing (hand-off rd-cover 4.4): its words are its name's only. */
export const PLACES: Record<TypedPlace, { name: string; empty: string; step: string }> = {
  title: { name: "Front title", empty: "Add a title", step: "Change the title" },
  back: { name: "Back text", empty: "Add text on the back", step: "Change the back text" },
  spine: { name: "Spine text", empty: "Add text on the spine", step: "Change the spine text" },
}

/** A scenario's start: a place being typed (with a draft and words of it picked), a place under the pointer, the
 *  places empty. */
export interface TextStart {
  typing?: TypedPlace
  draft?: string
  /** The draft's last letters picked, the caret at their start (as after as many Shift ←; rd-design-2-1 2, 4). */
  picked?: number
  hover?: TypedPlace
  empty?: boolean
}

/** The text a place holds: the spine's follows the title until edited (`spineText`). */
export const textOf = (cover: Cover, place: TypedPlace): string =>
  place === "spine" ? spineText(cover) : cover[place]

/** The cover with a place's text set; the spine's `undefined` makes it follow the title again (an Undo). */
export function withText(cover: Cover, place: TypedPlace, text: string | undefined): Cover {
  if (place !== "spine") return { ...cover, [place]: text ?? "" }
  if (text !== undefined) return { ...cover, spine: text }
  const { spine: _edited, ...follows } = cover
  return follows
}

/** The text a place holds: no line breaks (Enter keeps; a pasted break is a space). */
export const oneLine = (text: string) => text.replace(/\r\n|\r|\n/g, " ")

/** The cover a scenario starts with: the places emptied for CV16. */
export const withTextStart = (cover: Cover, start?: TextStart): Cover =>
  start?.empty ? { ...cover, title: "", back: "" } : cover

/** Whether a place's typing box and focus ring are light (rd-cover-2 4.10.1): the back and the title on the cloth
 *  (*Cloth with a photo*, *Type only*) by the cover's colour; never on the band; on *Photo all over* by the title's
 *  tone (a white title). */
export function lightText(cover: Cover, place: TypedPlace): boolean {
  if (place !== "title" || cover.design === "B" || cover.design === "C") return lightOn(cover.colour)
  return cover.design === "A" && titleColour(cover) === "#ffffff"
}

interface Typing {
  place: TypedPlace
  draft: string
}

/** A step of the history that changed a place: its text before and after (the spine's before is `undefined` while
 *  it followed the title); or the title's font (C16, `fonts.ts`); or the cover's photo (C7: its crop, a Replace, a
 *  Remove; a zoom being set changes its own step's `after`). The sample's own steps carry none. */
export type TextStep = Step & {
  text?: { place: TypedPlace; before: string | undefined; after: string }
  font?: FontChange
  photo?: { before: CoverPhotoShot; after: CoverPhotoShot }
}

/** The cover a step puts back (`undo`) or makes again (`redo`). */
function stepped(cover: Cover, step: TextStep, kind: "undo" | "redo"): Cover | null {
  const undo = kind === "undo"
  const { text: t, font: f, photo: p } = step
  if (t) return withText(cover, t.place, undo ? t.before : t.after)
  if (f) return withFont(cover, undo ? f.before : f.after)
  if (p) return withPhotoShot(cover, undo ? p.before : p.after)
  return null
}

const HISTORY_BUTTONS = '.pk-topbar button[aria-label="Undo"], .pk-topbar button[aria-label="Redo"]'

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

/** The Cover screen's text state: the place being typed and its draft, the places' hover at start, the history the
 *  top bar is mounted with (`bar.version` remounts it with a new step, as rd-book's `useArrange`). The top bar's
 *  Undo and Redo (buttons, Ctrl Z, Ctrl Shift Z outside a field) move this history with the bar's own. `steps`: the
 *  scenario's own steps after the sample's (C16: the title set in an added font). */
export function useCoverText(
  cover: Cover,
  onCover: (cover: Cover) => void,
  start?: TextStart,
  steps?: readonly TextStep[],
) {
  const [typing, setTyping] = useState<Typing | null>(() =>
    start?.typing ? { place: start.typing, draft: start.draft ?? textOf(cover, start.typing) } : null,
  )
  const [bar, setBar] = useState(() => {
    let history: History = sampleHistory(SAMPLE_BOOK.title)
    for (const step of steps ?? []) history = withStep(history, step)
    return { history, version: 0 }
  })

  /** The cover the faces draw: the draft in its place. */
  const shown: Cover = typing ? withText(cover, typing.place, oneLine(typing.draft)) : cover

  const begin = (place: TypedPlace) => {
    setTyping({ place, draft: textOf(cover, place) })
  }
  const draft = (text: string) => {
    setTyping((t) => (t ? { ...t, draft: text } : t))
  }
  /** Enter or a click elsewhere: the text kept (the field's own, or the draft); one step when it changed. */
  const keep = (text?: string) => {
    if (!typing) return
    setTyping(null)
    const { place } = typing
    const after = oneLine(text ?? typing.draft).trim()
    if (after === textOf(cover, place)) return
    const before = place === "spine" ? cover.spine : cover[place]
    const step: TextStep = { name: PLACES[place].step, text: { place, before, after } }
    setBar((b) => ({ history: withStep(b.history, step), version: b.version + 1 }))
    onCover(withText(cover, place, after))
  }
  /** Esc: the old text stays. */
  const restore = () => {
    setTyping(null)
  }
  /** A step made elsewhere on the screen (C17: the title set in a font that came in from a file). */
  const record = (step: TextStep) => {
    setBar((b) => ({ history: withStep(b.history, step), version: b.version + 1 }))
  }

  // the top bar's Undo and Redo: the bar moves its own history; this one moves with it and puts the text back
  useEffect(() => {
    const go = (kind: "undo" | "redo") => {
      const h = bar.history
      const step: TextStep | null = kind === "undo" ? undoStep(h) : redoStep(h)
      if (!step) return
      setBar((b) => ({ ...b, history: kind === "undo" ? undone(b.history) : redone(b.history) }))
      const next = stepped(cover, step, kind)
      if (next) onCover(next)
    }
    const live = (t: EventTarget | null) => {
      const b = t instanceof Element ? t.closest(HISTORY_BUTTONS) : null
      return b && b.getAttribute("aria-disabled") !== "true" ? b : null
    }
    const press = (b: Element) => {
      go(b.getAttribute("aria-label") === "Undo" ? "undo" : "redo")
    }
    // a pointer's click; a key's press is taken as the key goes down (the button may be off by its keyup)
    const onClick = (e: MouseEvent) => {
      const b = live(e.target)
      if (b && e.detail > 0) press(b)
    }
    let pressed: Element | null = null
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && pressed !== null && e.target === pressed) press(pressed)
      pressed = null
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) pressed = live(e.target)
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "z" || isField(e.target)) return
      go(e.shiftKey ? "redo" : "undo")
    }
    window.addEventListener("click", onClick, true)
    window.addEventListener("keyup", onKeyUp, true)
    window.addEventListener("keydown", onKey, true)
    return () => {
      window.removeEventListener("click", onClick, true)
      window.removeEventListener("keyup", onKeyUp, true)
      window.removeEventListener("keydown", onKey, true)
    }
  }, [bar.history, cover, onCover])

  /** Undo from outside the top bar (C7: a toast's `Undo`): the bar mounts afresh with the history one step back. */
  const undo = () => {
    const step: TextStep | null = undoStep(bar.history)
    if (!step) return
    setBar((b) => ({ history: undone(b.history), version: b.version + 1 }))
    const next = stepped(cover, step, "undo")
    if (next) onCover(next)
  }

  const picked = start?.picked ?? 0
  return { shown, typing, hover: start?.hover ?? null, picked, begin, draft, keep, restore, record, undo, bar }
}
