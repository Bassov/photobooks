import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import { boundsOf, DRAG_START_PX, keepOnSpread, moveFrames, sizeBox } from "./drag"
import { HANDLES, type HandleId, type HandleMode, handleSet, pressFrame, type Selection } from "./selection"
import {
  type Caught,
  catchAt,
  catchGaps,
  caughtAt,
  type EqualGaps,
  gapsAt,
  lineOf,
  lyingLineOf,
  movedEdges,
  movedEdgesY,
  NO_SNAP,
  SNAP_PX,
  type SnapState,
  snapTargets,
  snapTargetsY,
} from "./snap"
import { type DesignFrame, type DesignGuide, type DesignSpread, SPREAD_MM } from "./spreads"
import { type DesignStart, type DesignView, movable } from "./state"

/** What a press on the table took: a frame (Shift held or not; Alt carries a copy, D7) or one of the selected
 *  frame's handles. */
export type Grab = { frame: string; shift: boolean; alt?: boolean } | { handle: HandleId }

/** A copy carried with Alt let go: each new frame and the id of the frame it copies. */
export interface Copied {
  from: string
  copy: DesignFrame
}

export interface DragDeps {
  start: DesignStart
  spread: DesignSpread
  views: ReadonlySet<DesignView>
  frames: readonly DesignFrame[]
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  selected: Selection
  /** The spread's guides as they stand now (D2): an edge catches them (D5). */
  guides: readonly DesignGuide[]
  /** The locked frames (D6): they stay where they are. */
  locked?: ReadonlySet<string>
  /** A drag past 3 px met a locked frame of the selection (its ids): the status line says so (D6). */
  onLocked?: (sel: Selection) => void
  /** Copies carried with Alt were let go (D7): they join the spread and are selected. */
  onCopied?: (copies: readonly Copied[]) => void
}

const NONE: ReadonlySet<string> = new Set()

/** The copy of a frame, its id taken from the frame's and a count. */
const copyOf = (f: DesignFrame, n: number): DesignFrame => ({ ...f, id: `${f.id}-copy-${String(n)}` })

/** The scenario's still (FH07): the frame's copy moved by millimetres. */
function carriedStill(start: DesignStart, frames: readonly DesignFrame[]): readonly DesignFrame[] | null {
  const c = start.carrying
  const f = c ? frames.find((x) => x.id === c.id) : undefined
  if (!c || !f) return null
  return [{ ...copyOf(f, 0), x: f.x + c.by[0] / SPREAD_MM.w, y: f.y + c.by[1] / SPREAD_MM.h }]
}

/** Floating-point slack: did the frame end on the line it caught. */
const ON = 1e-9

/** The scenario's still: the line a frame's edge stands on and the equal gaps a frame stands at. */
function stillOf(start: DesignStart, spread: DesignSpread, frames: readonly DesignFrame[], guides: readonly DesignGuide[]) {
  const views = new Set(start.views)
  const line = start.caught ? caughtAt(spread, frames, start.caught.id, start.caught.edge, views, guides) : null
  const gaps = start.gaps ? gapsAt(frames, start.gaps, views) : null
  return line || gaps ? { lines: line ? [line] : [], gaps } : NO_SNAP
}

/** Moving and sizing in the kit (Designer spec rd-design 4.1, 4.5, 4.10): a press on a frame or a handle arms a
 *  drag, which starts after 3 px; a frame moves with the selection, a handle sizes its edges (Shift keeps the
 *  proportion), an edge catches the nearest line within 6 px on each axis (a guide first), a moved frame catches
 *  equal gaps across when nothing else caught there, and the lines, the measures and their labels show while they
 *  hold. Let go ends it; Esc, a lost pointer and the window's blur give the frames back. The scenario's caught
 *  picture is a still until the first press. A locked frame stays (D6): a drag of it alone moves nothing, a drag of
 *  a selection moves its other frames; past 3 px either says so once (`onLocked`). With Alt (D7, hand-off 4.1) the
 *  frames stay and their copies are carried instead, in the 2 px line without handles, snapping as any frame; let go
 *  they join the spread, selected (`onCopied`); Esc drops them. The scenario's carried copy is a still until the
 *  first press or key. */
export function useDrag({
  start,
  spread,
  views,
  frames,
  setFrames,
  selected,
  guides,
  locked = NONE,
  onLocked,
  onCopied,
}: DragDeps) {
  const [snap, setSnap] = useState<SnapState>(() => stillOf(start, spread, frames, guides))
  const [dragging, setDragging] = useState(false)
  /** The handle set a sizing press began with, held until it is let go (addendum rd-masters-1 4.1). */
  const [held, setHeld] = useState<HandleMode | null>(null)
  /** The copies carried with Alt (D7), or null. */
  const [carried, setCarried] = useState<readonly DesignFrame[] | null>(() => carriedStill(start, frames))
  const running = useRef<AbortController | null>(null)
  const copies = useRef(0)

  useEffect(
    () => () => {
      running.current?.abort()
    },
    [],
  )

  // The carried copy of a still goes at the first press or key.
  useEffect(() => {
    if (!start.carrying) return
    const ac = new AbortController()
    const end = () => {
      ac.abort()
      setCarried(null)
    }
    window.addEventListener("pointerdown", end, { capture: true, signal: ac.signal })
    window.addEventListener("keydown", end, { capture: true, signal: ac.signal })
    return () => {
      ac.abort()
    }
  }, [start.carrying])

  /** A press on locked frames only: nothing moves; past 3 px the status line says so, once. */
  const lockedDrag = (sel: Selection, x0: number, y0: number) => {
    const ac = new AbortController()
    running.current = ac
    const move = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < DRAG_START_PX) return
      ac.abort()
      onLocked?.(sel)
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", () => ac.abort(), opts)
    window.addEventListener("pointercancel", () => ac.abort(), opts)
  }

  /** A press: what it took, where (client px) and the paper's box on the screen (its size gives the zoom). */
  const grab = (what: Grab, x0: number, y0: number, paper: DOMRect) => {
    setSnap(NO_SNAP)
    running.current?.abort()
    let sel: Selection
    let handle: HandleId | null = null
    if ("handle" in what) {
      if (selected.length !== 1) return
      sel = selected
      handle = what.handle
    } else {
      sel = pressFrame(selected, what.frame, what.shift)
      if (!sel.includes(what.frame)) return
    }
    const ids = movable(sel, locked)
    const meets = ids.length < sel.length
    if (ids.length === 0) {
      lockedDrag(sel, x0, y0)
      return
    }
    // Alt carries copies: the frames stay, so they are targets of the snap and the copies are what moves
    const carry = "frame" in what && what.alt === true
    const from = new Map<string, Frame>(
      frames.filter((f) => ids.includes(f.id)).map((f) => [f.id, { x: f.x, y: f.y, w: f.w, h: f.h }]),
    )
    const made = carry
      ? frames.filter((f) => ids.includes(f.id)).map((f) => ({ from: f.id, copy: copyOf(f, ++copies.current) }))
      : []
    const copyId = (id: string) => made.find((c) => c.from === id)?.copy.id ?? id
    const targets = snapTargets(spread, frames, carry ? [] : ids, views, guides)
    const targetsY = snapTargetsY(views, guides)
    const others = views.has("snap") ? frames.filter((f) => carry || !ids.includes(f.id)) : []
    const reach = SNAP_PX / paper.width
    const reachY = SNAP_PX / paper.height
    const one = ids.length === 1 ? ids[0] : undefined
    const sized = handle && one ? from.get(one) : undefined
    setHeld(sized ? handleSet(sized.w * paper.width, sized.h * paper.height).mode : null)
    const ac = new AbortController()
    running.current = ac
    let started = false
    let moved: Copied[] = made

    const end = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setDragging(false)
      setSnap(NO_SNAP)
      setHeld(null)
      setCarried(null)
    }
    const giveBack = () => {
      if (!carry) setFrames((fs) => fs.map((f) => ({ ...f, ...from.get(f.id) })))
      end()
    }
    const letGo = () => {
      end()
      if (carry && started) onCopied?.(moved)
    }
    const moveTo = (dx: number, dy: number) => {
      const box = boundsOf([...from.values()])
      let [mx, my] = keepOnSpread(box, dx, dy)
      const hitY = catchAt(movedEdgesY({ ...box, y: box.y + my }), targetsY, reachY)
      const caughtY = hitY !== null && Math.abs(keepOnSpread(box, mx, my + hitY.shift)[1] - my - hitY.shift) < ON
      if (caughtY) my += hitY.shift
      const hit = catchAt(movedEdges({ ...box, x: box.x + mx }), targets, reach)
      const caughtX = hit !== null && Math.abs(keepOnSpread(box, mx + hit.shift, my)[0] - mx - hit.shift) < ON
      if (caughtX) mx += hit.shift
      let gaps: EqualGaps | null = null
      if (!caughtX) {
        const g = catchGaps({ ...box, x: box.x + mx, y: box.y + my }, others, reach)
        if (g && Math.abs(keepOnSpread(box, mx + g.shift, my)[0] - mx - g.shift) < ON) {
          mx += g.shift
          gaps = g.gaps
        }
      }
      const at = { ...box, x: box.x + mx, y: box.y + my }
      const lines: Caught[] = []
      const who = one === undefined ? undefined : copyId(one)
      if (caughtX) lines.push(lineOf(spread, hit.target, hit.edge, who))
      if (caughtY) lines.push(lyingLineOf(hitY.target, at, hitY.edge, who))
      if (carry) {
        moved = made.map((c) => {
          const was = from.get(c.from)
          return was ? { ...c, copy: { ...c.copy, x: was.x + mx, y: was.y + my } } : c
        })
        setCarried(moved.map((c) => c.copy))
      } else setFrames((fs) => moveFrames(fs, from, ids, mx, my))
      setSnap(lines.length > 0 || gaps ? { lines, gaps } : NO_SNAP)
    }
    const sizeTo = (id: string, h: HandleId, dx: number, dy: number, shift: boolean) => {
      const f0 = from.get(id)
      const spec = HANDLES.find((s) => s.id === h)
      if (!f0 || !spec) return
      const { fx, fy } = spec
      const edge = fx === 0 ? "l" : "r"
      const edgeY = fy === 0 ? "t" : "b"
      const hit = fx === 0.5 ? null : catchAt([{ edge, at: (fx === 0 ? f0.x : f0.x + f0.w) + dx }], targets, reach)
      const hitY =
        fy === 0.5 ? null : catchAt([{ edge: edgeY, at: (fy === 0 ? f0.y : f0.y + f0.h) + dy }], targetsY, reachY)
      const box = sizeBox(f0, h, dx + (hit?.shift ?? 0), dy + (hitY?.shift ?? 0), shift)
      const ends = fx === 0 ? box.x : box.x + box.w
      const endsY = fy === 0 ? box.y : box.y + box.h
      const lines: Caught[] = []
      if (hit && Math.abs(ends - hit.target.at) < ON) lines.push(lineOf(spread, hit.target, edge, id))
      if (hitY && Math.abs(endsY - hitY.target.at) < ON) lines.push(lyingLineOf(hitY.target, box, edgeY, id))
      setFrames((fs) => fs.map((f) => (f.id === id ? { ...f, ...box } : f)))
      setSnap(lines.length > 0 ? { lines, gaps: null } : NO_SNAP)
    }
    const move = (e: PointerEvent) => {
      const dxp = e.clientX - x0
      const dyp = e.clientY - y0
      if (!started) {
        if (Math.hypot(dxp, dyp) < DRAG_START_PX) return
        started = true
        setDragging(true)
        if (meets) onLocked?.(sel)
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
    window.addEventListener("pointerup", letGo, opts)
    window.addEventListener("pointercancel", giveBack, opts)
    window.addEventListener("blur", giveBack, opts)
    window.addEventListener("keydown", key, { ...opts, capture: true })
  }

  return { grab, snap, dragging, held, carried }
}
