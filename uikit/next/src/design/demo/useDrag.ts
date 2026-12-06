import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import { boundsOf, DRAG_START_PX, keepOnSpread, moveFrames, sizeBox } from "./drag"
import { HANDLES, type HandleId, type HandleMode, handleSet, pressFrame, type Selection } from "./selection"
import { type Caught, caughtAt, catchX, lineOf, movedEdges, SNAP_PX, snapTargets } from "./snap"
import type { DesignFrame, DesignSpread } from "./spreads"
import type { DesignStart, DesignView } from "./state"

/** What a press on the table took: a frame (Shift held or not) or one of the selected frame's handles. */
export type Grab = { frame: string; shift: boolean } | { handle: HandleId }

export interface DragDeps {
  start: DesignStart
  spread: DesignSpread
  views: ReadonlySet<DesignView>
  frames: readonly DesignFrame[]
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  selected: Selection
}

/** Floating-point slack: did the frame end on the line it caught. */
const ON = 1e-9

/** Moving and sizing in the kit (Designer spec rd-design 4.1, 4.5, 4.10): a press on a frame or a handle arms a
 *  drag, which starts after 3 px; a frame moves with the selection, a handle sizes its edges (Shift keeps the
 *  proportion), an edge catches the nearest line within 6 px and the line and its label show while it holds. Let go
 *  ends it; Esc, a lost pointer and the window's blur give the frames back. The scenario's caught picture is a still
 *  until the first press. */
export function useDrag({ start, spread, views, frames, setFrames, selected }: DragDeps) {
  const [caught, setCaught] = useState<Caught | null>(() =>
    start.caught ? caughtAt(spread, frames, start.caught.id, start.caught.edge, new Set(start.views)) : null,
  )
  const [dragging, setDragging] = useState(false)
  /** The handle set a sizing press began with, held until it is let go (addendum rd-masters-1 4.1). */
  const [held, setHeld] = useState<HandleMode | null>(null)
  const running = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      running.current?.abort()
    },
    [],
  )

  /** A press: what it took, where (client px) and the paper's box on the screen (its size gives the zoom). */
  const grab = (what: Grab, x0: number, y0: number, paper: DOMRect) => {
    setCaught(null)
    running.current?.abort()
    let ids: Selection
    let handle: HandleId | null = null
    if ("handle" in what) {
      if (selected.length !== 1) return
      ids = selected
      handle = what.handle
    } else {
      ids = pressFrame(selected, what.frame, what.shift)
      if (!ids.includes(what.frame)) return
    }
    const from = new Map<string, Frame>(
      frames.filter((f) => ids.includes(f.id)).map((f) => [f.id, { x: f.x, y: f.y, w: f.w, h: f.h }]),
    )
    const targets = snapTargets(spread, frames, ids, views)
    const reach = SNAP_PX / paper.width
    const one = ids.length === 1 ? ids[0] : undefined
    const sized = handle && one ? from.get(one) : undefined
    setHeld(sized ? handleSet(sized.w * paper.width, sized.h * paper.height).mode : null)
    const ac = new AbortController()
    running.current = ac
    let started = false

    const end = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setDragging(false)
      setCaught(null)
      setHeld(null)
    }
    const giveBack = () => {
      setFrames((fs) => fs.map((f) => ({ ...f, ...from.get(f.id) })))
      end()
    }
    const moveTo = (dx: number, dy: number) => {
      const box = boundsOf([...from.values()])
      const [kx, my] = keepOnSpread(box, dx, dy)
      let mx = kx
      const hit = catchX(movedEdges({ ...box, x: box.x + mx }), targets, reach)
      let line: Caught | null = null
      if (hit) {
        const [sx] = keepOnSpread(box, mx + hit.shift, my)
        if (Math.abs(sx - mx - hit.shift) < ON) {
          mx = sx
          line = lineOf(spread, hit.target, hit.edge, one)
        }
      }
      setFrames((fs) => moveFrames(fs, from, ids, mx, my))
      setCaught(line)
    }
    const sizeTo = (id: string, h: HandleId, dx: number, dy: number, shift: boolean) => {
      const f0 = from.get(id)
      const fx = HANDLES.find((s) => s.id === h)?.fx
      if (!f0 || fx === undefined) return
      const edge = fx === 0 ? "l" : "r"
      const hit = fx === 0.5 ? null : catchX([{ edge, x: (fx === 0 ? f0.x : f0.x + f0.w) + dx }], targets, reach)
      const box = sizeBox(f0, h, dx + (hit?.shift ?? 0), dy, shift)
      const ends = fx === 0 ? box.x : box.x + box.w
      const line = hit && Math.abs(ends - hit.target.x) < ON ? lineOf(spread, hit.target, edge, id) : null
      setFrames((fs) => fs.map((f) => (f.id === id ? { ...f, ...box } : f)))
      setCaught(line)
    }
    const move = (e: PointerEvent) => {
      const dxp = e.clientX - x0
      const dyp = e.clientY - y0
      if (!started) {
        if (Math.hypot(dxp, dyp) < DRAG_START_PX) return
        started = true
        setDragging(true)
      }
      const dx = dxp / paper.width
      const dy = dyp / paper.height
      if (handle && one) sizeTo(one, handle, dx, dy, e.shiftKey)
      else moveTo(dx, dy)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      giveBack()
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", end, opts)
    window.addEventListener("pointercancel", giveBack, opts)
    window.addEventListener("blur", giveBack, opts)
    window.addEventListener("keydown", key, { ...opts, capture: true })
  }

  return { grab, caught, dragging, held }
}
