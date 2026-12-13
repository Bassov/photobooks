import { useCallback, useEffect, useRef, useState } from "react"
import { redone, redoStep, sampleHistory, undone, undoStep, withStep, type History, type Step } from "../../frame/demo/state"

/* Design's steps of Undo in rd-frame's history (as Arrange's, `book/demo/useArrange.ts`). The top bar keeps its own
   history, read once as it mounts, so a new step mounts it afresh (`bar.version` is its key); its Undo and Redo
   (the buttons, Ctrl Z, Ctrl Shift Z) are followed here and run the step's own way back or on. Kit only. */

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

const HISTORY_BUTTONS = '.pk-topbar button[aria-label="Undo"], .pk-topbar button[aria-label="Redo"]'

/** What a step does when it is taken back and when it is done again. */
export interface StepActions {
  undo: () => void
  redo: () => void
}

/** A run of keys ends after this much rest (spec rd-design 4.1: one step for a run of arrows). */
export const RUN_REST_MS = 600

/** Pushes a step; `run` names a run of keys (the arrows on one selection) that folds into one step. */
export type Push = (name: string, actions: StepActions, run?: string) => unknown

interface Run {
  step: Step
  key: string
  at: number
}

export function useHistory(title: string) {
  const [bar, setBar] = useState(() => ({ history: sampleHistory(title), version: 0 }))
  const history = useRef<History>(bar.history)
  const kept = useRef(new WeakMap<Step, StepActions>())
  /** A step is being taken back from outside the top bar (`takeBack`). */
  const outside = useRef(false)
  /** The run of keys the last step belongs to, while it may still grow. */
  const run = useRef<Run | null>(null)

  /** The run's step done further: its redo goes to where the run is now, its undo stays where the run began. */
  const extend = useCallback((step: Step, actions: StepActions) => {
    const was = kept.current.get(step)
    kept.current.set(step, { undo: was ? was.undo : actions.undo, redo: actions.redo })
  }, [])

  /** A gesture done: one step named `name` on the history. Returns the step (for `takeBack`). A step of the same
   *  `run` as the last one done, under `RUN_REST_MS` after it, grows that step instead (`extend`). */
  const push = useCallback(
    (name: string, actions: StepActions, key?: string): Step => {
      const now = performance.now()
      const r = run.current
      if (key !== undefined && r && r.key === key && now - r.at < RUN_REST_MS && undoStep(history.current) === r.step) {
        extend(r.step, actions)
        r.at = now
        return r.step
      }
      const step: Step = { name }
      kept.current.set(step, actions)
      run.current = key === undefined ? null : { step, key, at: now }
      const h = withStep(history.current, step)
      history.current = h
      setBar((b) => ({ history: h, version: b.version + 1 }))
      return step
    },
    [extend],
  )

  const go = useCallback((kind: "undo" | "redo") => {
    const h = history.current
    const step = kind === "undo" ? undoStep(h) : redoStep(h)
    if (!step) return
    // an Undo or Redo ends the run of keys: the next arrow is a step of its own
    run.current = null
    history.current = kind === "undo" ? undone(h) : redone(h)
    // the top bar reads the history as it mounts: a step taken back from outside it (a toast's Undo) mounts it afresh
    if (outside.current) setBar((b) => ({ history: history.current, version: b.version + 1 }))
    const k = kept.current.get(step)
    if (k) k[kind]()
  }, [])

  /** A toast's `Undo` (D15): takes `step` back as Ctrl Z does, while it is still the last step done; else nothing. */
  const takeBack = useCallback(
    (step: Step) => {
      if (undoStep(history.current) !== step) return
      outside.current = true
      go("undo")
      outside.current = false
    },
    [go],
  )

  useEffect(() => {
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
      // keys do nothing while a frame turns (`useTurn`)
      if (document.documentElement.classList.contains("pk-turning")) return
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

  return { bar, push, takeBack }
}
