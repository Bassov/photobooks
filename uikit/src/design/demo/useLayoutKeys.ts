import {
  createElement,
  type Dispatch,
  Fragment,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { MOVE_MS } from "../../book/demo/useLayouts"
import type { TableStatus } from "../../frame/Table/Table"
import { fittingLayouts, relaid } from "./layouts"
import type { Selection } from "./selection"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"
import type { StepActions } from "./useHistory"
import { onSpread } from "./useSelection"

/** How long the layout's sentence stands; how long the line takes to leave (as `useLock`'s). */
const NOTE_MS = 2500
const OUT_MS = 240
/** The sentences' ids start apart from the other lines', so the line comes in afresh after theirs. */
const FIRST_ID = 3_000_000

/** rd-book has no sentence for it (Designer decision, spec 4.8). */
const ONLY_ONE = "Only one layout fits these photos"

type Status = TableStatus & { id: number }

export interface LayoutKeysDeps {
  start: DesignStart
  /** The spread's index in the book. */
  spread: number
  frames: readonly DesignFrame[]
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  setSelected: Dispatch<SetStateAction<Selection>>
  push: (name: string, actions: StepActions) => unknown
  /** A text frame is typed in: the keys are its own. */
  typing: boolean
}

/** `Shift [` and `Shift ]` in Design (hand-off rd-design 4.8, D19): the layout before or after among those that suit
 *  the spread, one step of Undo; the frames move in rd-book's 240 ms and the status line names the layout for 2.5 s
 *  (`Layout 2 of 5, Hero + grid`). With one layout that suits nothing changes and the line says so. A scenario's
 *  `stepped` runs once as it opens; its sentence is a still until the first press or key. */
export function useLayoutKeys(deps: LayoutKeysDeps) {
  const [kept, setKept] = useState(deps.start.layout ?? "hero-grid")
  const [status, setStatus] = useState<Status | null>(null)
  const [moving, setMoving] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const moveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const still = useRef(false)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(moveTimer.current)
    },
    [],
  )

  const say = (text: ReactNode, asStill: boolean) => {
    clearTimeout(timer.current)
    setStatus((s) => ({ text, id: (s?.id ?? FIRST_ID) + 1 }))
    still.current = asStill
    if (asStill) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => {
      setStatus((s) => (s ? { ...s, out: true } : s))
      timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), reduced ? 0 : OUT_MS)
    }, NOTE_MS)
  }

  const step = (by: 1 | -1, asStill = false) => {
    const { spread, frames, setFrames, setSelected, push } = deps
    const fitting = fittingLayouts(spread, frames)
    const n = fitting.length
    if (n < 2) {
      say(ONLY_ONE, asStill)
      return
    }
    const i = fitting.findIndex((l) => l.id === kept)
    const k = (i + by + n) % n
    const to = fitting[k]
    if (!to) return
    const before = [...frames]
    const after = relaid(frames, to)
    const from = kept
    const set = (fs: DesignFrame[], id: string) => () => {
      setFrames(fs)
      setKept(id)
      const ids = new Set(fs.map((f) => f.id))
      setSelected((sel) => sel.filter((s) => ids.has(s)))
      setMoving(true)
      clearTimeout(moveTimer.current)
      moveTimer.current = setTimeout(() => {
        setMoving(false)
      }, MOVE_MS)
    }
    set(after, to.id)()
    push("Change layout", { undo: set(before, from), redo: set(after, to.id) })
    say(
      createElement(Fragment, null, `Layout ${String(k + 1)} of ${String(n)}, `, createElement("b", null, to.name)),
      asStill,
    )
  }
  const latest = useRef(step)
  useLayoutEffect(() => {
    latest.current = step
  })

  // the scenario's step, once, as the demo opens
  const started = useRef(false)
  useEffect(() => {
    const by = deps.start.stepped
    if (!by || started.current) return
    started.current = true
    latest.current(by, true)
  }, [deps.start.stepped])

  const typing = deps.typing
  useEffect(() => {
    const dropStill = () => {
      if (!still.current) return
      still.current = false
      setStatus(null)
    }
    const key = (e: KeyboardEvent) => {
      if (typing || !onSpread(e.target)) return
      dropStill()
      if (e.ctrlKey || e.metaKey || e.altKey || !e.shiftKey || e.repeat || e.defaultPrevented) return
      const by = e.code === "BracketRight" ? 1 : e.code === "BracketLeft" ? -1 : 0
      if (by === 0) return
      e.preventDefault()
      latest.current(by)
    }
    window.addEventListener("pointerdown", dropStill, { capture: true })
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("pointerdown", dropStill, { capture: true })
      window.removeEventListener("keydown", key)
    }
  }, [typing])

  return { status, moving }
}
