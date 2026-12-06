import { useEffect, useRef, useState } from "react"
import type { PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import { redone, redoStep, sampleHistory, undone, undoStep, withStep, type History, type Step } from "../../frame/demo/state"
import { clampCrop } from "../PhotoInFrame/PhotoInFrame"
import { type Crop, NO_CROP } from "../SpreadPaper/SpreadPaper"
import type { Photo, Spread } from "./book"

/* The spread's photos in Arrange, live (spec rd-book 4, hand-off 4.4): which one is selected, its crop, Rotate
   and Remove; each gesture one step of Undo in rd-frame's history. The top bar keeps its own history
   (`useBarDemo`, read once as it mounts), so a new step mounts it afresh with the history and the step; its
   Undo and Redo (the buttons, Ctrl Z, Ctrl Shift Z) are followed here and take the spread back or on. Kit only. */

/** The spread as Undo keeps it. */
export interface ArrangeState {
  photos: readonly (Photo | null)[]
  crops: readonly Crop[]
}

/** Where Arrange starts: the photo selected, the crops of the frames, the status line held. */
export interface ArrangeStart {
  selected?: number
  crops?: readonly (Crop | undefined)[]
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

const HISTORY_BUTTONS = '.pk-topbar button[aria-label="Undo"], .pk-topbar button[aria-label="Redo"]'

export function useArrange(spread: Spread, title: string, start: ArrangeStart) {
  const [state, setState] = useState<ArrangeState>(() => ({
    photos: spread.photos,
    crops: spread.photos.map((_, i) => start.crops?.[i] ?? NO_CROP),
  }))
  const [selected, setSelected] = useState<number | null>(start.selected ?? null)
  const [on, setOn] = useState<PhotoBarToggle | null>(null)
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
      photos: state.photos.map((p, j) => (j === selected ? null : p)),
      crops: state.crops.map((c, j) => (j === selected ? NO_CROP : c)),
    }
    push("Remove the photo", state, after)
    setState(after)
    select(null)
  }

  // the top bar's Undo and Redo: the same step leaves its history and, when it is the spread's, the spread
  useEffect(() => {
    const go = (kind: "undo" | "redo") => {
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
    }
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
  }, [])

  return { state, selected, on, setOn, bar, select, letGo, zoom, move, moved, rotate, remove }
}
