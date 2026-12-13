import { type Dispatch, type SetStateAction, useEffect, useLayoutEffect, useRef } from "react"
import type { Step } from "../../frame/demo/state"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { fill, fillOff, fillWords } from "./fill"
import type { KeptFrames } from "./photos"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"
import type { StepActions } from "./useHistory"

export interface FillDeps {
  start: DesignStart
  /** The spread on the table (its index) and its frames' setter. */
  spread: number
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  /** The book's frames: this spread's as they stand, the others' as Design left them. */
  book: KeptFrames
  /** The frames of the other spreads Design keeps. */
  setKept: Dispatch<SetStateAction<KeptFrames>>
  /** The tray's photos in its order. */
  tray: readonly TrayPhoto[]
  queue: ToastQueue
  push: (name: string, actions: StepActions) => Step
  takeBack: (step: Step) => void
}

/** `Fill empty frames` in Design (D19): one step of Undo over every spread it changes, and the toast with `Undo`
 *  (hand-off 4.8). `off` is the button's tooltip when there is nothing to do. A scenario's `fill` runs it once as the
 *  demo opens, through this same code. */
export function useFill(deps: FillDeps) {
  const off = fillOff(deps.book, deps.tray)
  const run = () => {
    const { book, tray, spread, setFrames, setKept, queue } = deps
    if (fillOff(book, tray)) return
    const done = fill(book, tray)
    const changed = Object.keys(done.book).map(Number)
    const before = Object.fromEntries(changed.map((i) => [i, book[i]]))
    const apply = (state: Readonly<Record<number, readonly DesignFrame[] | undefined>>) => () => {
      const here = state[spread]
      if (changed.includes(spread) && here) setFrames([...here])
      setKept((k) => {
        const next: Record<number, readonly DesignFrame[]> = { ...k }
        for (const i of changed) {
          if (i === spread) continue
          const fs = state[i]
          if (fs) next[i] = fs
          else delete next[i]
        }
        return next
      })
    }
    apply(done.book)()
    const step = deps.push("Fill empty frames", { undo: apply(before), redo: apply(done.book) })
    queue.add({
      text: fillWords(done),
      action: {
        label: "Undo",
        onAction: () => {
          deps.takeBack(step)
        },
      },
    })
  }
  const latest = useRef(run)
  useLayoutEffect(() => {
    latest.current = run
  })
  const started = useRef(false)
  useEffect(() => {
    if (!deps.start.fill || started.current) return
    started.current = true
    latest.current()
  }, [deps.start.fill])
  return { off, run: () => latest.current() }
}
