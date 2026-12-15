import { createElement, Fragment, useCallback, useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import type { TableStatus } from "../../frame/Table/Table"
import { pressedFrame } from "../DesignSurface/DesignSurface"
import { type HandleMode, handleSet, type Selection } from "./selection"
import type { DesignFrame } from "./spreads"
import { type Angles, angleOf, type DesignStart, type TurnPointer } from "./state"
import {
  angleWords,
  cursorFor,
  type Point,
  type ScreenFrame,
  TURN,
  type TurnCorner,
  turnAngle,
  turnCorner,
  turnImage,
} from "./turn"
import type { StepActions } from "./useHistory"

import type { TurnPlace } from "../types"
/** The place beside a corner under the pointer: the frame, the corner and the image (0 … 345). */
export type { TurnPlace } from "../types"

/** How long the line takes to leave after the turn is let go (spec rd-frame 4.1, `--t-move`). */
const OUT_MS = 240
/** The turn's lines start far from the lock's and the guides' own, so each comes in afresh. */
const FIRST_ID = 2_000_000
/** The custom property the cursor rules read (`DesignSurface.css`). */
export const TURN_CURSOR_VAR = "--pk-turn-cursor"
/** The document's class while a frame turns: the image holds over everything. */
export const TURNING_CLASS = "pk-turning"

type Status = TableStatus & { id: number }

/** `Angle 6°` (rd-design-1 4.2): the word, the number in `<b>`. */
export const angleLine = (deg: number) => createElement(Fragment, null, "Angle ", createElement("b", null, angleWords(deg)))

/** A frame on the screen from its fractions and the paper's box. */
export const screenOf = (f: Frame, paper: DOMRect): ScreenFrame => ({
  cx: paper.left + (f.x + f.w / 2) * paper.width,
  cy: paper.top + (f.y + f.h / 2) * paper.height,
  w: f.w * paper.width,
  h: f.h * paper.height,
})

export interface TurnDeps {
  start: DesignStart
  frames: readonly DesignFrame[]
  selected: Selection
  locked: ReadonlySet<string>
  /** The handle set a sizing drag holds (D24); the box's own set when null. */
  held: HandleMode | null
  /** A press under 3 px in a place: what a press there would do with no place (a frame's id, null the paper). */
  onClick: (id: string | null, shift: boolean) => void
  /** A turn let go at a new angle: one step of Undo. */
  push: (name: string, actions: StepActions) => void
}

/** Turning a frame from the page in the kit (Designer spec rd-design-1 4; D23). The frames' angles as the scenario
 *  starts them; the place beside a corner of the one selected frame with handles (`data-turn` on the table); a press
 *  there arms a turn that starts at 3 px: the angle follows the pointer's direction from the middle in whole degrees
 *  (Shift: 15°), the status line tells it, the image holds over everything. Let go: one step `Turn frame`; Esc, a
 *  lost pointer and the window's blur give the angle back. A click there acts on what lies under. The scenario's
 *  pictures of the pointer and its held turn are stills (`DesignStart.pointers`, `turning`). */
export function useTurn({ start, frames, selected, locked, held, onClick, push }: TurnDeps) {
  const [angles, setAngles] = useState<Angles>(() => ({ ...start.angles }))
  const [place, setPlace] = useState<TurnPlace | null>(null)
  const [turning, setTurning] = useState(false)
  const [pointers, setPointers] = useState<readonly TurnPointer[]>(() =>
    start.turning ? [start.turning] : (start.pointers ?? []),
  )
  const [status, setStatus] = useState<Status | null>(() =>
    start.turning ? { text: angleLine(angleOf(start.angles ?? {}, start.turning.id)), id: FIRST_ID } : null,
  )
  const holding = useRef(start.turning ?? null)
  const running = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lineId = useRef(FIRST_ID)

  useEffect(
    () => () => {
      running.current?.abort()
      clearTimeout(timer.current)
      document.documentElement.classList.remove(TURNING_CLASS)
      document.documentElement.style.removeProperty(TURN_CURSOR_VAR)
    },
    [],
  )

  // The held turn of a still ends at the first press or key: the angle stays, the line and the picture leave;
  // Esc gives back the angle it was turned from.
  useEffect(() => {
    const end = () => {
      if (!holding.current) return false
      holding.current = null
      setStatus(null)
      setPointers([])
      return true
    }
    const press = () => {
      end()
    }
    const key = (e: KeyboardEvent) => {
      const h = holding.current
      if (!h || !end() || e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      setAngles((a) => ({ ...a, [h.id]: h.from }))
    }
    window.addEventListener("pointerdown", press, { capture: true })
    window.addEventListener("keydown", key, { capture: true })
    return () => {
      window.removeEventListener("pointerdown", press, { capture: true })
      window.removeEventListener("keydown", key, { capture: true })
    }
  }, [])

  /** The place under a point (client px) over `target`, or null: the Select tool, one selected frame with handles,
   *  and the pointer on the table, not on a handle's hit, the bars or the hand. */
  const placeAt = (x: number, y: number, target: EventTarget | null, paper: DOMRect): TurnPlace | null => {
    if (running.current || !(target instanceof Element)) return null
    if (!target.closest(".pk-table-view") || target.closest(".pk-table-view[data-hand], [data-hit]")) return null
    // The Frame and Text tools (D7), a frame typed in (D16) and Crop (D20) show no place: their state joins here.
    if (selected.length !== 1) return null
    const [id] = selected
    const f = frames.find((x) => x.id === id)
    if (!f || locked.has(f.id)) return null
    const s = screenOf(f, paper)
    const a = angleOf(angles, f.id)
    const corner = turnCorner(s, a, { x, y }, held ?? handleSet(s.w, s.h).mode)
    return corner ? { id: f.id, corner, image: turnImage(corner, a) } : null
  }

  /** The pointer moved over the table without a button: the place under it; the still's pictures go. */
  const hover = (x: number, y: number, target: EventTarget | null, paper: DOMRect) => {
    setPointers((p) => (p.length > 0 && !holding.current ? [] : p))
    const next = placeAt(x, y, target, paper)
    setPlace((p) =>
      p === next || (p && next && p.id === next.id && p.corner === next.corner && p.image === next.image) ? p : next,
    )
  }

  const leave = useCallback(() => {
    setPlace(null)
  }, [])

  const fade = () => {
    clearTimeout(timer.current)
    setStatus((s) => (s ? { ...s, out: true } : s))
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), reduced ? 0 : OUT_MS)
  }

  /** A press with the first button (client px, the target, the paper's box): a place arms a turn and takes the
   *  press (true); elsewhere it is left to what lies under (false). */
  const press = (x0: number, y0: number, target: EventTarget | null, paper: DOMRect, shift0: boolean): boolean => {
    const p = placeAt(x0, y0, target, paper)
    const f = p ? frames.find((x) => x.id === p.id) : undefined
    if (!p || !f) return false
    const id = p.id
    const middle = screenOf(f, paper)
    const from: Point = { x: x0, y: y0 }
    const a0 = angleOf(angles, id)
    const root = document.documentElement
    const ac = new AbortController()
    running.current = ac
    let started = false
    let last = a0
    let to: Point = from
    let shift = shift0
    const set = (a: number) => {
      setAngles((s) => (angleOf(s, id) === a ? s : { ...s, [id]: a }))
    }
    const show = () => {
      last = turnAngle(a0, from, to, { x: middle.cx, y: middle.cy }, shift) ?? last
      set(last)
      root.style.setProperty(TURN_CURSOR_VAR, cursorFor(turnImage(p.corner, last), true))
      clearTimeout(timer.current)
      setStatus((s) => (s && !s.out && s.id === lineId.current ? { ...s, text: angleLine(last) } : { text: angleLine(last), id: lineId.current }))
    }
    const finish = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      root.classList.remove(TURNING_CLASS)
      root.style.removeProperty(TURN_CURSOR_VAR)
      setTurning(false)
    }
    const giveBack = () => {
      finish()
      if (!started) return
      set(a0)
      clearTimeout(timer.current)
      setStatus(null)
    }
    const up = () => {
      finish()
      if (!started) {
        const under = target ? pressedFrame(target) : undefined
        if (under !== undefined) onClick(under, shift0)
        return
      }
      fade()
      const after = last
      if (after !== a0)
        push("Turn frame", {
          undo: () => {
            set(a0)
          },
          redo: () => {
            set(after)
          },
        })
    }
    const move = (e: PointerEvent) => {
      to = { x: e.clientX, y: e.clientY }
      shift = e.shiftKey
      if (!started) {
        if (Math.hypot(to.x - from.x, to.y - from.y) < TURN.start) return
        started = true
        lineId.current += 1
        setPlace(null)
        setTurning(true)
        root.classList.add(TURNING_CLASS)
      }
      show()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        giveBack()
        return
      }
      if (!started) return
      // other keys do nothing while the frame turns; Shift is read as it goes down or up
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Shift" && (e.type === "keydown") !== shift) {
        shift = e.type === "keydown"
        show()
      }
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", up, opts)
    window.addEventListener("pointercancel", giveBack, opts)
    window.addEventListener("blur", giveBack, opts)
    window.addEventListener("keydown", key, { ...opts, capture: true })
    window.addEventListener("keyup", key, { ...opts, capture: true })
    return true
  }

  return {
    angles,
    setAngles,
    place,
    cursor: place ? cursorFor(place.image, false) : null,
    turning,
    pointers,
    status,
    hover,
    leave,
    press,
  }
}
