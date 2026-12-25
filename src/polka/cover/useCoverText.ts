import { useState } from 'react'
import { lightOn, type CoverPanelName } from '../../core'
import { dispatchBookOp } from '../../editor/bookStore'
import { takeBackTyping, useTypingDraft } from '../../editor/typingDraft'
import {
  oneLine,
  spineText,
  type Cover,
  type CoverTextState,
  type TypedPlace,
} from '../kitCover'

/** The book's cover panel a place types into. */
const PANEL: Readonly<Record<TypedPlace, CoverPanelName>> = {
  title: 'front',
  back: 'back',
  spine: 'spine',
}

/** The text a place holds: the spine's follows the title until it has its own. */
export const textOf = (cover: Cover, place: TypedPlace): string =>
  place === 'spine' ? spineText(cover) : cover[place]

/** The cover with a place's text set (a draft drawn on the faces). */
export function withText(cover: Cover, place: TypedPlace, text: string): Cover {
  return { ...cover, [place]: text }
}

/**
 * Whether a place's typing box and focus ring are light (the kit's rule, rd-cover-2 4.10.1): the back, the spine and
 * the title on the cloth (*Cloth with a photo*, *Type only*) by the cover's colour; never on the band; on *Photo all
 * over* by the title's tone (a white title).
 */
export function lightText(cover: Cover, place: TypedPlace): boolean {
  if (place !== 'title' || cover.design === 'B' || cover.design === 'C') {
    return lightOn(cover.colour)
  }
  // the kit's `titleColour` on *Photo all over*: white over a photo that takes it, ink on a bare or missing place
  return (
    cover.design === 'A' &&
    cover.photoState === undefined &&
    cover.photo.onPhoto === 'white'
  )
}

interface Typing {
  place: TypedPlace
  draft: string
  /** The session's history key: its writes while typing and the kept text are one step. */
  key: string
}

/** A place's text into the book (an unchanged one is the same book: no step). */
function write(place: TypedPlace, text: string, key: string): void {
  dispatchBookOp(
    { type: 'setCoverText', panel: PANEL[place], text: oneLine(text).trim() },
    key,
  )
}

/** One undo step per typing session: a fresh key, so two sessions on one place are two steps. */
const sessionKey = () => `cover-text:${crypto.randomUUID()}`

/** What the Cover screen's text places take: the drawn cover, each place's state, the keep and the Esc. */
export interface CoverText {
  /** The cover the faces draw: the draft in its place. */
  shown: Cover
  /** The place being typed, if any. */
  typing: TypedPlace | null
  /** A place's state for the kit's `CoverText` / `Spine`. */
  stateOf: (place: TypedPlace) => CoverTextState
  /** Enter, a click elsewhere, Tab: the text kept (the field's own, or the draft); one step when it changed. */
  keep: (text?: string) => void
  /** Esc: the old words stay. */
  restore: () => void
}

/**
 * The Cover screen's text places (Designer Spec rd-prod-w5 §5 P34b; the kit's four states: at rest, under the
 * pointer, typed, empty). Typing draws a draft on the faces; leaving the place keeps it as one `setCoverText` step
 * (`Edit cover text`), from the first key to leaving it; Esc brings the old words back and records nothing. The
 * draft reaches the book a moment after the last key too, and when the screen or the tab is left
 * (`useTypingDraft`), in the same step.
 */
export function useCoverText(cover: Cover): CoverText {
  const [typing, setTyping] = useState<Typing | null>(null)
  const typed = useTypingDraft()
  const shown = typing
    ? withText(cover, typing.place, oneLine(typing.draft))
    : cover

  const draft = (text: string) => {
    setTyping((t) => (t ? { ...t, draft: text } : t))
    if (!typing) return
    const { place, key } = typing
    typed.type(() => {
      write(place, text, key)
    })
  }
  const keep = (text?: string) => {
    if (!typing) return
    setTyping(null)
    typed.drop()
    write(typing.place, text ?? typing.draft, typing.key)
  }
  const restore = () => {
    if (typing) takeBackTyping(typed, typing.key)
    setTyping(null)
  }
  const stateOf = (place: TypedPlace): CoverTextState => ({
    typing: typing?.place === place,
    light: lightText(shown, place),
    onBegin: () => {
      setTyping({ place, draft: textOf(cover, place), key: sessionKey() })
    },
    onDraft: draft,
  })
  return { shown, typing: typing?.place ?? null, stateOf, keep, restore }
}
