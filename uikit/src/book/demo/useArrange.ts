import { useCallback, useEffect, useRef, useState } from "react"
import type { PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import { redone, redoStep, sampleHistory, undone, undoStep, withStep, type History, type Step } from "../../frame/demo/state"
import { clampCrop } from "../PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../SpreadPaper/SpreadPaper"
import type { Photo, Spread } from "./book"
import { MAX_ON_SPREAD, type PageSide, relaid } from "./dropPlaces"
import type { Layout } from "./layouts"

/* The spread's photos in Arrange, live (spec rd-book 4, hand-off 4.4): which one is selected, its crop, Rotate
   and Remove; each gesture one step of Undo in rd-frame's history. The top bar keeps its own history
   (`useBarDemo`, read once as it mounts), so a new step mounts it afresh with the history and the step; its
   Undo and Redo (the buttons, Ctrl Z, Ctrl Shift Z) are followed here and take the spread back or on. Kit only. */

/** The spread as Undo keeps it: each frame's photo, crop and caption (`""`: none), and the tray's placed state
 *  where Replace changed it (by photo id); `layout` once photos dropped on a white page laid it out again (rd-book
 *  B6): its frames take the photos in order. */
export interface ArrangeState {
  photos: readonly (Photo | null)[]
  crops: readonly Crop[]
  captions: readonly string[]
  placed: Readonly<Record<string, boolean>>
  layout?: Layout
  /** The layout kept in the bar, by Shuffle or in the Layouts sheet (none: the spread's own); its frames take the
   *  photos in order. */
  chosen?: Layout
}

/** Where Arrange starts: the photo selected, the crops of the frames, the captions, Caption or Replace on and,
 *  with Caption on, what the field holds as it opens. */
export interface ArrangeStart {
  selected?: number
  crops?: readonly (Crop | undefined)[]
  captions?: readonly (string | undefined)[]
  on?: PhotoBarToggle
  draft?: string
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

const HISTORY_BUTTONS = '.pk-topbar button[aria-label="Undo"], .pk-topbar button[aria-label="Redo"]'

export function useArrange(spread: Spread, title: string, start: ArrangeStart) {
  const [state, setState] = useState<ArrangeState>(() => ({
    photos: spread.photos,
    crops: spread.photos.map((_, i) => start.crops?.[i] ?? NO_CROP),
    // the scenario's captions, else the ones the spread starts with (`Spread.captions`)
    captions: spread.photos.map((_, i) => start.captions?.[i] ?? spread.captions?.[i] ?? ""),
    placed: {},
  }))
  const [selected, setSelected] = useState<number | null>(start.selected ?? null)
  const [on, setOn] = useState<PhotoBarToggle | null>(start.on ?? null)
  const [bar, setBar] = useState(() => ({ history: sampleHistory(title), version: 0 }))
  const history = useRef<History>(bar.history)
  const kept = useRef(new WeakMap<Step, { before: ArrangeState; after: ArrangeState }>())
  // the step of the zoom being set: its later values change that step, not add more
  const zooming = useRef<Step | null>(null)

  const push = (name: string, before: ArrangeState, after: ArrangeState) => {
    const step: Step = { name: `${name} on pages ${spread.pages}` }
    kept.current.set(step, { before, after })
    const h = withStep(history.current, step)
    history.current = h
    setBar((b) => ({ history: h, version: b.version + 1 }))
    return step
  }
  const withCrop = (i: number, c: Crop): ArrangeState => ({
    ...state,
    crops: state.crops.map((x, j) => (j === i ? c : x)),
  })

  const select = (i: number | null) => {
    zooming.current = null
    if (i !== selected) setOn(null)
    setSelected(i !== null && state.photos[i] ? i : null)
  }
  const letGo = () => select(null)

  const zoom = (value: number) => {
    if (selected === null) return
    const after = withCrop(selected, clampCrop({ ...state.crops[selected], zoom: value }))
    const step = zooming.current
    const was = step ? kept.current.get(step) : undefined
    if (step && was) kept.current.set(step, { before: was.before, after })
    else zooming.current = push("Zoom the photo", state, after)
    setState(after)
  }
  const move = (c: Crop) => {
    if (selected === null) return
    zooming.current = null
    setState(withCrop(selected, c))
  }
  const moved = (from: Crop) => {
    if (selected !== null) push("Move the photo", withCrop(selected, from), state)
  }
  const rotate = () => {
    if (selected === null) return
    zooming.current = null
    const c = state.crops[selected]
    const after = withCrop(selected, { ...c, turn: (c.turn + 1) % 4 })
    push("Rotate the photo", state, after)
    setState(after)
  }
  const remove = () => {
    if (selected === null) return
    const after = {
      ...state,
      photos: state.photos.map((p, j) => (j === selected ? null : p)),
      crops: state.crops.map((c, j) => (j === selected ? NO_CROP : c)),
    }
    push("Remove the photo", state, after)
    setState(after)
    select(null)
  }

  const commit = (name: string, after: ArrangeState) => {
    zooming.current = null
    push(name, state, after)
    setState(after)
  }

  /** A layout kept (the bar's, Shuffle's, the sheet's): one step of Undo; the selected photo is let go. */
  const choose = (layout: Layout, name: string) => {
    if (layout.id === (state.chosen ?? spread.layout).id) return
    commit(name, { ...state, chosen: layout })
    select(null)
  }

  /** Replace (hand-off 4.5): the photo chosen in the tray takes the selected frame (`withPhoto`). Replace goes
   *  off, the frame stays selected. */
  const replace = (photo: Photo, placedElsewhere: boolean) => {
    setOn(null)
    if (selected === null) return
    const after = withPhoto(state, selected, photo, placedElsewhere)
    if (after !== state) commit("Replace the photo", after)
  }

  /** Photos from the tray dropped on frame `i` (hand-off 4.3, spec 4.3): the first takes the frame, the others
   *  the spread's empty frames in order; what finds no frame stays in the tray. Returns how many were added. */
  const place = (i: number, photos: readonly { photo: Photo; placedElsewhere: boolean }[]) => {
    let after = state
    let added = 0
    photos.forEach(({ photo, placedElsewhere }, n) => {
      const here = after.photos.some((p) => p?.id === photo.id)
      const at = n === 0 ? i : here ? -1 : after.photos.indexOf(null)
      if (at < 0) return
      const next = withPhoto(after, at, photo, placedElsewhere)
      if (next !== after) added += 1
      after = next
    })
    if (after !== state) commit(photos.length > 1 ? `Place ${String(photos.length)} photos` : "Place the photo", after)
    return added
  }

  /** Tray photos dropped on the white page `side` (hand-off 4.3): those not on the spread yet join it, first on the
   *  left page or last on the right one, as many as it still holds (6), and it lays itself out again; each keeps its
   *  crop and caption. One step of Undo. Returns how many joined. */
  const join = (side: PageSide, photos: readonly Photo[]) => {
    const on = state.photos.flatMap((p, i) =>
      p ? [{ photo: p, crop: state.crops[i] ?? NO_CROP, caption: state.captions[i] ?? "" }] : [],
    )
    const fresh = photos
      .filter((p) => !on.some((o) => o.photo.id === p.id))
      .slice(0, MAX_ON_SPREAD - on.length)
      .map((photo) => ({ photo, crop: NO_CROP, caption: "" }))
    if (fresh.length === 0) return 0
    const all = side === "L" ? [...fresh, ...on] : [...on, ...fresh]
    const placed = { ...state.placed }
    for (const f of fresh) placed[f.photo.id] = true
    commit(fresh.length > 1 ? `Add ${String(fresh.length)} photos` : "Add the photo", {
      photos: all.map((x) => x.photo),
      crops: all.map((x) => x.crop),
      captions: all.map((x) => x.caption),
      placed,
      layout: relaid(all.length),
      chosen: state.chosen,
    })
    return fresh.length
  }

  /** A frame's photo dropped on frame `j`: the two swap (an empty frame takes it and `i` is left empty). */
  const swap = (i: number, j: number) => {
    const photo = state.photos[i]
    if (!photo || i === j) return
    commit(state.photos[j] ? "Swap the photos" : "Move the photo", withPhoto(state, j, photo, true))
  }

  /** A frame's photo dropped on the tray: the frame is left empty, the photo is unplaced. */
  const takeOut = (i: number) => {
    const photo = state.photos[i]
    if (!photo) return
    commit("Take the photo out", {
      ...state,
      photos: state.photos.map((p, k) => (k === i ? null : p)),
      crops: state.crops.map((c, k) => (k === i ? NO_CROP : c)),
      placed: { ...state.placed, [photo.id]: false },
    })
  }

  /** The caption of frame `i` kept (Enter or a click elsewhere): one step of Undo when it changed. Returns
   *  `true` when an empty field removed a caption (its toast). */
  const caption = (i: number, text: string) => {
    zooming.current = null
    const t = text.trim()
    if (t === state.captions[i]) return false
    const after = { ...state, captions: state.captions.map((c, k) => (k === i ? t : c)) }
    push(t ? "Caption the photo" : "Remove the caption", state, after)
    setState(after)
    return t === ""
  }

  // Undo and Redo over the same history: the step leaves it and, when it is the spread's, the spread goes back
  const go = useCallback((kind: "undo" | "redo") => {
    const h = history.current
    const step = kind === "undo" ? undoStep(h) : redoStep(h)
    if (!step) return
    history.current = kind === "undo" ? undone(h) : redone(h)
    zooming.current = null
    const k = kept.current.get(step)
    if (!k) return
    const s = kind === "undo" ? k.before : k.after
    setState(s)
    setSelected((i) => (i !== null && s.photos[i] ? i : null))
  }, [])

  /** Undo from outside the top bar (a toast's `Undo`): the bar mounts afresh with the history one step back. */
  const undo = () => {
    go("undo")
    setBar((b) => ({ history: history.current, version: b.version + 1 }))
  }

  // the top bar's Undo and Redo (the buttons, Ctrl Z, Ctrl Shift Z)
  useEffect(() => {
    const live = (t: EventTarget | null) => {
      const b = t instanceof Element ? t.closest(HISTORY_BUTTONS) : null
      return b && b.getAttribute("aria-disabled") !== "true" ? b : null
    }
    const press = (b: Element) => go(b.getAttribute("aria-label") === "Undo" ? "undo" : "redo")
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
  }, [go])

  return {
    state,
    selected,
    on,
    setOn,
    bar,
    select,
    letGo,
    zoom,
    move,
    moved,
    rotate,
    remove,
    replace,
    place,
    join,
    swap,
    takeOut,
    caption,
    choose,
    undo,
  }
}

/** `photo` in frame `i`. One already on this spread swaps with what is there; one placed elsewhere sends what is
 *  there to its place (it stays placed); an unplaced one sends it back to the tray. Both frames lose their crop.
 *  The same state when the photo is in frame `i` already. */
export function withPhoto(state: ArrangeState, i: number, photo: Photo, placedElsewhere: boolean): ArrangeState {
  const old = state.photos[i] ?? null
  const j = state.photos.findIndex((p) => p?.id === photo.id)
  if (j === i) return state
  const placed = { ...state.placed, [photo.id]: true }
  if (old && j < 0 && !placedElsewhere) placed[old.id] = false
  return {
    ...state,
    photos: state.photos.map((p, k) => (k === i ? photo : k === j ? old : p)),
    crops: state.crops.map((c, k) => (k === i || k === j ? NO_CROP : c)),
    placed,
  }
}
