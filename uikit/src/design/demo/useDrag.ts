import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import { boundsOf, DRAG_START_PX, keepOnSpread, moveFrames, sizeBox } from "./drag"
import {
  HANDLES,
  type HandleId,
  type HandleMode,
  handleSet,
  marqueeBox,
  marqueePick,
  marqueeSelection,
  pressGroup,
  scaledInto,
  type Selection,
} from "./selection"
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
import type { StepActions } from "./useHistory"

/** What a press on the table took: a frame (Shift held or not; Alt carries a copy, D7), one of the selected frame's
 *  or the group's handles, or the paper or the table outside every frame, where a marquee starts (D8). */
export type Grab =
  | { frame: string; shift: boolean; alt?: boolean }
  | { handle: HandleId }
  | { marquee: true; shift: boolean }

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
  /** The marquee picked these frames, or Esc gave back the selection there was (D8). */
  onSelect?: (sel: Selection) => void
  /** A move or a size let go where the frames did not stand (spec rd-design 4.1): one step of Undo per drag. */
  push?: (name: string, actions: StepActions) => unknown
}

type Frames = DesignFrame[]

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
 *  first press or key. Several frames (D8): a press outside every frame draws the marquee (`marqueeDrag`); the
 *  group's handles size the box around the selection's frames that can move, which scale with it. */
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
  onSelect,
  push,
}: DragDeps) {
  const [snap, setSnap] = useState<SnapState>(() => stillOf(start, spread, frames, guides))
  const [dragging, setDragging] = useState(false)
  /** The handle set a sizing press began with, held until it is let go (addendum rd-masters-1 4.1). */
  const [held, setHeld] = useState<HandleMode | null>(null)
  /** The copies carried with Alt (D7), or null. */
  const [carried, setCarried] = useState<readonly DesignFrame[] | null>(() => carriedStill(start, frames))
  /** The marquee being drawn (D8), fractions of the spread, or null. */
  const [marquee, setMarquee] = useState<Frame | null>(start.marquee ?? null)
  const running = useRef<AbortController | null>(null)
  const copies = useRef(0)

  useEffect(
    () => () => {
      running.current?.abort()
    },
    [],
  )

  // The carried copy and the marquee of a still go at the first press or key.
  useEffect(() => {
    if (!start.carrying && !start.marquee) return
    const ac = new AbortController()
    const end = () => {
      ac.abort()
      setCarried(null)
      setMarquee(null)
    }
    window.addEventListener("pointerdown", end, { capture: true, signal: ac.signal })
    window.addEventListener("keydown", end, { capture: true, signal: ac.signal })
    return () => {
      ac.abort()
    }
  }, [start.carrying, start.marquee])

  /** A press on the paper or the table outside every frame (D8, hand-off 4.3): past 3 px the marquee is drawn and
   *  every frame it shares 1 px with is selected at once (with Shift after the selection there was); let go, the
   *  selection stays; Esc, a lost pointer and the window's blur give back the selection there was. */
  const marqueeDrag = (shift: boolean, x0: number, y0: number, paper: DOMRect) => {
    const before = selected
    const fx = (x: number) => (x - paper.left) / paper.width
    const fy = (y: number) => (y - paper.top) / paper.height
    const ac = new AbortController()
    running.current = ac
    let started = false
    const end = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setDragging(false)
      setMarquee(null)
    }
    const giveBack = () => {
      onSelect?.(before)
      end()
    }
    const move = (e: PointerEvent) => {
      if (!started) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < DRAG_START_PX) return
        started = true
        setDragging(true)
      }
      const box = marqueeBox(fx(x0), fy(y0), fx(e.clientX), fy(e.clientY))
      setMarquee(box)
      onSelect?.(marqueeSelection(before, marqueePick(frames, box, { w: paper.width, h: paper.height }), shift))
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
    if ("marquee" in what) {
      marqueeDrag(what.shift, x0, y0, paper)
      return
    }
    let sel: Selection
    let handle: HandleId | null = null
    if ("handle" in what) {
      // one frame's handles, or the group's (D8): the group sizes the frames of it that can move
      if (selected.length === 0) return
      sel = selected
      handle = what.handle
    } else {
      sel = pressGroup(selected, what.frame, what.shift)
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
    const targetsY = snapTargetsY(spread, frames, carry ? [] : ids, views, guides)
    const others = views.has("snap") ? frames.filter((f) => carry || !ids.includes(f.id)) : []
    const reach = SNAP_PX / paper.width
    const reachY = SNAP_PX / paper.height
    const one = ids.length === 1 ? ids[0] : undefined
    // the box a handle sizes: the one frame's, or the group's around the frames that can move (D8)
    const sized = handle ? boundsOf([...from.values()]) : undefined
    setHeld(sized ? handleSet(sized.w * paper.width, sized.h * paper.height).mode : null)
    const ac = new AbortController()
    running.current = ac
    let started = false
    let moved: Copied[] = made
    /** Where the drag last put the frames (from where they stood), or null while they stand there: the redo. */
    let last: ((fs: readonly DesignFrame[]) => Frames) | null = null
    const back = (fs: readonly DesignFrame[]): Frames => fs.map((f) => ({ ...f, ...from.get(f.id) }))
    const put = (to: ((fs: readonly DesignFrame[]) => Frames) | null) => {
      last = to
      setFrames((fs) => (to ? to(fs) : back(fs)))
    }

    const end = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setDragging(false)
      setSnap(NO_SNAP)
      setHeld(null)
      setCarried(null)
    }
    const giveBack = () => {
      if (!carry) setFrames(back)
      end()
    }
    const letGo = () => {
      end()
      if (carry && started) onCopied?.(moved)
      // a move or a size of the frames is one step of Undo, taken as it is let go (not per pointer move)
      const to = last
      if (!carry && started && to) {
        const many = ids.length > 1 ? "frames" : "frame"
        push?.(`${handle ? "Size" : "Move"} ${many}`, {
          undo: () => {
            setFrames(back)
          },
          redo: () => {
            setFrames(to)
          },
        })
      }
      // a click on a frame of several (no drag, no Shift) picks it alone (D8)
      if (!started && "frame" in what && !what.shift && sel.length > 1) onSelect?.([what.frame])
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
      } else {
        const [ax, ay] = [mx, my]
        put(ax === 0 && ay === 0 ? null : (fs) => moveFrames(fs, from, ids, ax, ay))
      }
      setSnap(lines.length > 0 || gaps ? { lines, gaps } : NO_SNAP)
    }
    /** The box sized by its handle; a group's frames scale with it, each keeping its place in the box. */
    const sizeTo = (f0: Frame, h: HandleId, dx: number, dy: number, shift: boolean) => {
      const spec = HANDLES.find((s) => s.id === h)
      if (!spec) return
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
      if (hit && Math.abs(ends - hit.target.at) < ON) lines.push(lineOf(spread, hit.target, edge, one))
      if (hitY && Math.abs(endsY - hitY.target.at) < ON) lines.push(lyingLineOf(hitY.target, box, edgeY, one))
      const same = box.x === f0.x && box.y === f0.y && box.w === f0.w && box.h === f0.h
      put(same ? null : (fs) => scaledInto(fs, from, f0, box))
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
      if (handle && sized) sizeTo(sized, handle, dx, dy, e.shiftKey)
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

  return { grab, snap, dragging, held, carried, marquee }
}
