import { useCallback, useEffect, useRef, useState } from "react"
import type { CarriedBox } from "../Carried/Carried"
import { type Gap, gapAt } from "./dropPlaces"

/* A spread carried by its label row in the whole book (rd-book hand-off 4.7 *Carried*, Designer spec 4.3, item B7):
   a press on the label row (not on its `Shuffle` or "…") becomes a carry after 4 px; the paper hangs where the row
   was taken, its own place stays faint; the gap under the pointer shows the line of 4.3 with no word, between two
   spreads, before the first and after the last (`gapAt`), never beside the spread's own place, where nothing would
   change. A drop on a line moves the spread there; a drop on nothing, Esc or a lost pointer: the paper goes back
   in 240 ms and nothing changes. Kit only. */

/** A scenario's start (WB06): spread `index` in the hand, held over gap `gap` (`gapAt`'s `at`: between spreads
 *  `gap - 1` and `gap`), the pointer on the label row's height, as though it had been carried there. The real
 *  pointer takes it on; a click drops it. */
export interface SpreadCarryStart {
  index: number
  gap: number
}

/** What the hand holds: the spread, its paper's box in the whole book's wrap (untransformed), the gap under the
 *  pointer and, going back, its own place. */
export interface SpreadHand {
  index: number
  x: number
  y: number
  width: number
  height: number
  gap: Gap | null
  back: CarriedBox | null
}

/** Movement before a press becomes a carry (spec 4.3). */
const THRESHOLD = 4
/** The held scenario's grip: over the label's page numbers, the middle of the 24 px row under the paper. */
const GRIP_X = 20
const LABEL_MID = 12

const WRAP = ".pk-flatplan .pk-fp-wrap"
const GRID = ".pk-flatplan .pk-fp-grid"
/** Spread `i`'s cell (the cover and the front endpaper come first). */
const cellSel = (i: number) => `${GRID} > :nth-child(${String(i + 3)})`
const paperOf = (i: number) => document.querySelector<HTMLElement>(`${cellSel(i)} .pk-fp-paper`)
/** Spread `i`'s paper where it stands at rest: its half (a spread's paper fills it), not the paper itself, which a
 *  pointer on the label row has hovered into its 4 px lift (a 240 ms transition a press lands anywhere inside) */
const restOf = (i: number) => document.querySelector<HTMLElement>(`${cellSel(i)} .pk-fp-half`)
const wrapBox = () => document.querySelector(WRAP)?.getBoundingClientRect() ?? null

/** The gap under the pointer for spread `index`: outside any paper, not beside its own place. */
function gapFor(x: number, y: number, index: number): Gap | null {
  const el = document.elementFromPoint(x, y)
  const grid = el?.closest(".pk-flatplan") && !el.closest(".pk-fp-paper") ? document.querySelector<HTMLElement>(GRID) : null
  const gap = grid ? gapAt(grid, x, y) : null
  return gap && gap.at !== index && gap.at !== index + 1 ? gap : null
}

const sameGap = (a: Gap | null, b: Gap | null) => a?.at === b?.at && a?.left === b?.left && a?.top === b?.top

/** A click that ends a carry is not a click on what lies under it. */
function swallowClick() {
  const swallow = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0)
}

export function useSpreadCarry(start: SpreadCarryStart | undefined, onDrop: (index: number, at: number) => void) {
  const [hand, setHand] = useState<SpreadHand | null>(null)
  const now = useRef<SpreadHand | null>(null)
  now.current = hand
  const drop = useRef(onDrop)
  drop.current = onDrop
  // where the paper was taken, from its top left corner
  const grip = useRef({ dx: 0, dy: 0 })

  /** The hand at the pointer (window px). */
  const at = useCallback((h: Omit<SpreadHand, "x" | "y" | "gap">, x: number, y: number): SpreadHand | null => {
    const w = wrapBox()
    if (!w) return null
    const gap = gapFor(x, y, h.index)
    return { ...h, x: x - grip.current.dx - w.left, y: y - grip.current.dy - w.top, gap }
  }, [])

  const lift = useCallback(
    (index: number, x: number, y: number, dx: number, dy: number) => {
      const paper = paperOf(index)
      if (!paper) return false
      const r = paper.getBoundingClientRect()
      grip.current = { dx, dy }
      const h = at({ index, width: r.width, height: r.height, back: null }, x, y)
      setHand(h)
      return h !== null
    },
    [at],
  )

  const follow = useCallback(
    (x: number, y: number) => {
      setHand((h) => {
        if (!h || h.back) return h
        const next = at(h, x, y)
        return next ? { ...next, gap: sameGap(next.gap, h.gap) ? h.gap : next.gap } : h
      })
    },
    [at],
  )

  /** Let go where the pointer is (`p`): into the gap there, or back to its own place; no `p`: back. */
  const release = useCallback((p: { x: number; y: number } | null) => {
    const h = now.current
    if (!h || h.back) return
    const gap = p ? gapFor(p.x, p.y, h.index) : null
    if (gap) {
      setHand(null)
      drop.current(h.index, gap.at)
      return
    }
    const paper = paperOf(h.index)
    const w = wrapBox()
    if (!paper || !w) {
      setHand(null)
      return
    }
    const r = paper.getBoundingClientRect()
    setHand({ ...h, gap: null, back: { x: r.left - w.left, y: r.top - w.top, width: r.width, height: r.height } })
  }, [])

  /** A press on spread `index`'s label row: a carry once it has moved 4 px. */
  const press = useCallback(
    (e: { clientX: number; clientY: number; pointerId: number; button: number }, index: number) => {
      if (e.button !== 0 || now.current) return
      // the grip is taken from the paper at rest: once it carries, the book's papers drop their hover lift
      // (`[data-carrying]`), and the hand lifts from the place its source keeps
      const paper = restOf(index)?.getBoundingClientRect()
      if (!paper) return
      const x0 = e.clientX
      const y0 = e.clientY
      let active = false
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return
        if (!active) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < THRESHOLD) return
          active = lift(index, m.clientX, m.clientY, x0 - paper.left, y0 - paper.top)
          if (!active) return end()
        }
        m.preventDefault()
        follow(m.clientX, m.clientY)
      }
      const up = (u: PointerEvent) => {
        if (u.pointerId !== e.pointerId) return
        end()
        if (!active) return
        swallowClick()
        release({ x: u.clientX, y: u.clientY })
      }
      const cancel = () => {
        end()
        if (active) release(null)
      }
      const end = () => {
        window.removeEventListener("pointermove", move)
        window.removeEventListener("pointerup", up)
        window.removeEventListener("pointercancel", cancel)
      }
      window.addEventListener("pointermove", move)
      window.addEventListener("pointerup", up)
      window.addEventListener("pointercancel", cancel)
    },
    [lift, follow, release],
  )

  // Esc puts it back
  useEffect(() => {
    if (!hand || hand.back) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      release(null)
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [hand, release])

  // a scenario's start: held over its gap once the book stands, the pointer on the label row's height; the pointer
  // takes it on, a click drops it
  const held = useRef(start)
  useEffect(() => {
    const s = held.current
    if (!s) return
    let raf = 0
    let tries = 0
    const place = () => {
      const a = document.querySelector(`${cellSel(s.gap - 1)}`)?.getBoundingClientRect()
      const b = document.querySelector(`${cellSel(s.gap)}`)?.getBoundingClientRect()
      const paper = paperOf(s.index)?.getBoundingClientRect()
      if (!a || !b || !paper || !wrapBox()) {
        tries += 1
        if (tries < 60) raf = requestAnimationFrame(place)
        return
      }
      const x = (a.right + b.left) / 2
      const y = a.top + paper.height + LABEL_MID
      lift(s.index, x, y, GRIP_X, paper.height + LABEL_MID)
    }
    raf = requestAnimationFrame(place)
    return () => cancelAnimationFrame(raf)
  }, [lift])
  const isHeld = hand !== null && !hand.back && held.current !== undefined
  useEffect(() => {
    if (!isHeld) return
    const move = (m: PointerEvent) => follow(m.clientX, m.clientY)
    const down = (d: PointerEvent) => {
      d.preventDefault()
      d.stopPropagation()
    }
    const up = (u: PointerEvent) => {
      held.current = undefined
      swallowClick()
      release({ x: u.clientX, y: u.clientY })
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerdown", down, true)
    window.addEventListener("pointerup", up, true)
    return () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerdown", down, true)
      window.removeEventListener("pointerup", up, true)
    }
  }, [isHeld, follow, release])

  /** The way back is over: the spread is itself again in its place. */
  const settled = useCallback(() => {
    held.current = undefined
    setHand(null)
  }, [])

  return { hand, press, settled }
}
