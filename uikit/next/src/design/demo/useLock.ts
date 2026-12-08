import {
  createElement,
  type Dispatch,
  Fragment,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import type { TableStatus } from "../../frame/Table/Table"
import { nudgeStep } from "./drag"
import { ARROWS, type Selection, SHIFT_STEP } from "./selection"
import type { DesignFrame } from "./spreads"
import { type DesignStart, lockToggled, movable } from "./state"
import type { StepActions } from "./useHistory"
import { onSpread } from "./useSelection"

/** How long the sentence stands; how long the line takes to leave (spec rd-frame 4.1, `--t-move`). */
const NOTE_MS = 2500
const OUT_MS = 240
/** The sentences' ids start far from the guides' own, so the line comes in afresh after the other one. */
const FIRST_ID = 1_000_000

/** The status line for a gesture or a key a locked frame refuses (hand-off rd-design 4.1, 4.3). */
export function lockedWords(count: number, someMove: boolean): ReactNode {
  if (someMove) return "The locked frame stays where it is"
  const key = createElement("b", null, "Ctrl L")
  return count > 1
    ? createElement(Fragment, null, "These frames are locked. ", key, " unlocks them")
    : createElement(Fragment, null, "This frame is locked. ", key, " unlocks it")
}

type Status = TableStatus & { id: number }

/** Locked frames in the kit (Designer spec rd-design 4.1, D6): the locked ids as the scenario starts them (the
 *  angles are `useTurn`'s, D23); `Ctrl L` locks the selection, or unlocks it when all of it is locked. An arrow or Del on
 *  a locked frame leaves it and says so on the status line for 2.5 s; an arrow still moves the selection's other
 *  frames. `stopped` is the same sentence for a drag (`useDrag`). The scenario's sentence is a still until the
 *  first press or key. */
export function useLock(
  start: DesignStart,
  selected: Selection,
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>,
  /** The spread's frames and the history: the free frames' nudge is one step of Undo (`nudgeStep`). */
  frames: readonly DesignFrame[],
  push?: (name: string, actions: StepActions) => unknown,
) {
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set(start.locked ?? []))
  const [status, setStatus] = useState<Status | null>(() =>
    // FH05: the one locked frame; FH11 (D8): a selection whose other frames move
    start.lockNote ? { text: lockedWords(1, movable(start.selected ?? [], new Set(start.locked)).length > 0), id: FIRST_ID } : null,
  )
  const still = useRef(start.lockNote === true)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )

  const dropStill = useCallback(() => {
    if (!still.current) return
    still.current = false
    setStatus(null)
  }, [])

  /** A gesture or a key on the selection met a locked frame: the sentence for 2.5 s, then the line leaves. */
  const stopped = useCallback(
    (sel: Selection) => {
      dropStill()
      const text = lockedWords(sel.length, movable(sel, locked).length > 0)
      clearTimeout(timer.current)
      setStatus((s) => (s && !s.out ? { ...s, text } : { text, id: (s?.id ?? FIRST_ID) + 1 }))
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      timer.current = setTimeout(() => {
        setStatus((s) => (s ? { ...s, out: true } : s))
        timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), reduced ? 0 : OUT_MS)
      }, NOTE_MS)
    },
    [locked, dropStill],
  )

  useEffect(() => {
    const press = () => dropStill()
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || !onSpread(e.target)) return
      dropStill()
      if (e.ctrlKey) {
        if (e.code !== "KeyL" || e.shiftKey || selected.length === 0) return
        e.preventDefault()
        setLocked((l) => lockToggled(l, selected))
        return
      }
      const dir = ARROWS[e.key]
      const del = e.key === "Delete" || e.key === "Backspace"
      if ((!dir && !del) || !selected.some((id) => locked.has(id))) return
      // Before the selection's own arrows (`useSelection` leaves a key taken here).
      e.preventDefault()
      const free = movable(selected, locked)
      if (dir && free.length > 0) {
        const step = e.shiftKey ? SHIFT_STEP : 1
        nudgeStep(frames, free, dir[0] * step, dir[1] * step, setFrames, push)
      }
      stopped(selected)
    }
    window.addEventListener("pointerdown", press, { capture: true })
    window.addEventListener("keydown", key, { capture: true })
    return () => {
      window.removeEventListener("pointerdown", press, { capture: true })
      window.removeEventListener("keydown", key, { capture: true })
    }
  }, [frames, selected, locked, setFrames, push, stopped, dropStill])

  return { locked, setLocked, status, stopped }
}
