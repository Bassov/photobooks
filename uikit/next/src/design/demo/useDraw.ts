import { useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import type { TableStatus } from "../../frame/Table/Table"
import { DRAG_START_PX } from "./drag"
import { bigEnough, drawSnapped, newFrameLine, type SpreadPoint } from "./draw"
import { catchAt, type Caught, lineOf, movedEdges, SNAP_PX, snapTargets, snapTargetsY } from "./snap"
import type { DesignFrame, DesignGuide, DesignSpread } from "./spreads"
import type { DesignStart, DesignView } from "./state"

/** The id the frame being drawn goes by (its snap lines leave its line open). */
export const NEW_FRAME_ID = "new-frame"
/** How long the line takes to leave after the drawing is let go (spec rd-frame 4.1, `--t-move`). */
const OUT_MS = 240
/** The drawing's lines start far from the turn's, the lock's and the guides' own, so each comes in afresh. */
const FIRST_ID = 3_000_000

/** The frame being drawn: its box and the snap lines its edges stand on. */
export interface Drawn {
  box: Frame
  lines: readonly Caught[]
}

type Status = TableStatus & { id: number }

export interface DrawDeps {
  start: DesignStart
  spread: DesignSpread
  views: ReadonlySet<DesignView>
  frames: readonly DesignFrame[]
  guides: readonly DesignGuide[]
  /** A box let go at 5 × 5 mm or more: the new empty frame. */
  onDrawn: (box: Frame) => void
  /** A press let go before it moved 3 px (where, on the spread): the Text tool's click makes a frame (D16). */
  onClick?: (at: SpreadPoint) => void
}

/** The scenario's still (FH08): the box and the line its named edge stands on. */
function stillOf(start: DesignStart, spread: DesignSpread, frames: readonly DesignFrame[], guides: readonly DesignGuide[]) {
  const d = start.drawing
  if (!d) return null
  const edge = d.edge
  const hit = edge
    ? catchAt(
        movedEdges(d.box).filter((e) => e.edge === edge),
        snapTargets(spread, frames, [], new Set(start.views), guides),
        1e-9,
      )
    : null
  return { box: d.box, lines: hit && edge ? [lineOf(spread, hit.target, edge, NEW_FRAME_ID)] : [] }
}

/** Drawing a frame with the Frame tool in the kit (Designer spec rd-design 4.2; hand-off rd-design 4.2): a press on
 *  the paper arms it, it starts after 3 px; the box runs from the press to the pointer, cut to the spread, its edges
 *  catch as a moved frame's do, Shift keeps it square, Alt draws it from the middle (both read at every move and as
 *  the keys go down or up). `New frame 77 × 68.6 mm` stands on the status line while it runs. Let go: a box of
 *  5 × 5 mm or more is the new frame (`onDrawn`); a click or a smaller box makes nothing. Esc, a lost pointer and the
 *  window's blur make nothing. The scenario's drawing is a still until the first press or key. */
export function useDraw({ start, spread, views, frames, guides, onDrawn, onClick }: DrawDeps) {
  const [drawn, setDrawn] = useState<Drawn | null>(() => stillOf(start, spread, frames, guides))
  const [status, setStatus] = useState<Status | null>(() =>
    start.drawing ? { text: newFrameLine(start.drawing.box), id: FIRST_ID } : null,
  )
  const holding = useRef(start.drawing !== undefined)
  const running = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lineId = useRef(FIRST_ID)

  useEffect(
    () => () => {
      running.current?.abort()
      clearTimeout(timer.current)
    },
    [],
  )

  // The still ends at the first press or key: the box and the line leave.
  useEffect(() => {
    const end = () => {
      if (!holding.current) return
      holding.current = false
      setDrawn(null)
      setStatus(null)
    }
    window.addEventListener("pointerdown", end, { capture: true })
    window.addEventListener("keydown", end, { capture: true })
    return () => {
      window.removeEventListener("pointerdown", end, { capture: true })
      window.removeEventListener("keydown", end, { capture: true })
    }
  }, [])

  const fade = () => {
    clearTimeout(timer.current)
    setStatus((s) => (s ? { ...s, out: true } : s))
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), reduced ? 0 : OUT_MS)
  }

  /** A press of the Frame tool on the paper (client px, the paper's box on the screen). */
  const press = (x0: number, y0: number, paper: DOMRect) => {
    running.current?.abort()
    const at = (x: number, y: number): SpreadPoint => ({
      x: (x - paper.left) / paper.width,
      y: (y - paper.top) / paper.height,
    })
    const a = at(x0, y0)
    const targets = snapTargets(spread, frames, [], views, guides)
    const targetsY = snapTargetsY(spread, frames, [], views, guides)
    const reach = { x: SNAP_PX / paper.width, y: SNAP_PX / paper.height }
    const ac = new AbortController()
    running.current = ac
    let started = false
    let last: Drawn | null = null
    let to = { x: x0, y: y0 }
    let square = false
    let middle = false

    const show = () => {
      last = drawSnapped(spread, a, at(to.x, to.y), { square, middle }, targets, targetsY, reach, NEW_FRAME_ID)
      setDrawn(last)
      clearTimeout(timer.current)
      const text = newFrameLine(last.box)
      setStatus((s) => (s && !s.out && s.id === lineId.current ? { ...s, text } : { text, id: lineId.current }))
    }
    const finish = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setDrawn(null)
    }
    const giveBack = () => {
      finish()
      clearTimeout(timer.current)
      setStatus(null)
    }
    const up = () => {
      finish()
      if (!started) {
        onClick?.(a)
        return
      }
      fade()
      if (last && bigEnough(last.box)) onDrawn(last.box)
    }
    const move = (e: PointerEvent) => {
      to = { x: e.clientX, y: e.clientY }
      square = e.shiftKey
      middle = e.altKey
      if (!started) {
        if (Math.hypot(to.x - x0, to.y - y0) < DRAG_START_PX) return
        started = true
        lineId.current += 1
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
      // Shift and Alt are read as they go down or up; other keys wait for the drawing to end
      e.preventDefault()
      e.stopPropagation()
      const down = e.type === "keydown"
      if (e.key === "Shift" && down !== square) square = down
      else if (e.key === "Alt" && down !== middle) middle = down
      else return
      show()
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", up, opts)
    window.addEventListener("pointercancel", giveBack, opts)
    window.addEventListener("blur", giveBack, opts)
    window.addEventListener("keydown", key, { ...opts, capture: true })
    window.addEventListener("keyup", key, { ...opts, capture: true })
  }

  return { drawn, status, press, drawing: drawn !== null }
}
