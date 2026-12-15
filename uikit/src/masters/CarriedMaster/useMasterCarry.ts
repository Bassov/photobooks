import { useCallback, useEffect, useRef, useState } from "react"
import type { CarriedBox } from "../../book/Carried/Carried"

/* A master carried from the Masters row onto a spread of the whole book in Design (rd-masters M5; hand-off 4.1
   *Carried*, Spec 4.1): a press on a master's picture becomes a carry after 3 px; before that a click is a click.
   The master keeps its place, faint; the spread under the pointer that can take it is lit (the cover, the
   endpapers, the back, the row and a spread that already has this master take nothing). Let go on a spread that
   takes it, its master changes; Esc, a lost pointer or a drop anywhere else: the picture goes back to its place in
   240 ms and nothing changes. Not by keyboard (Spec 4.1: the tag's menu is the keyboard's way). It follows rd-book's
   `useCarry` (B5), which carries photos only (its sources, targets and way back are photos'). Kit only. */

/** What the hand holds: the master, the pointer (window px), the spread under it that takes the master (by index)
 *  and, going back, the master's paper in the row. */
export interface MasterHand {
  letter: string
  x: number
  y: number
  over: number | null
  back: CarriedBox | null
}

/** A scenario's start (MR08): master `letter` in the hand, held still over the spread of `pages` at `at` (fractions
 *  of its paper), as though it had been carried there. The real pointer takes it on; a click drops it. */
export interface MasterCarryStart {
  letter: string
  pages: string
  at: { x: number; y: number }
}

/** Movement before a press becomes a carry (Spec 4.1). */
const THRESHOLD = 3

const SPREADS = '.pk-flatplan .pk-fp-cell[data-kind="spread"]'
const paperOfMaster = (letter: string) =>
  document.querySelector<HTMLElement>(`.pk-mcell[data-letter="${CSS.escape(letter)}"] > .pk-master-paper`)
const boxOf = (el: Element): CarriedBox => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

/** The spread under the pointer, by its index among the spreads (the paper or its label row); null for anything
 *  else. */
function spreadAt(x: number, y: number): number | null {
  const cell = document.elementFromPoint(x, y)?.closest(SPREADS)
  return cell ? [...document.querySelectorAll(SPREADS)].indexOf(cell) : null
}

/** A click that ends a carry is not a click on what lies under it. */
function swallowClick() {
  const swallow = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0)
}

/** `takes(letter, index)`: whether spread `index` takes master `letter` (not when it has it). `onDrop`: it does. */
export function useMasterCarry(
  start: MasterCarryStart | undefined,
  takes: (letter: string, index: number) => boolean,
  onDrop: (letter: string, index: number) => void,
) {
  const [hand, setHand] = useState<MasterHand | null>(null)
  const now = useRef<MasterHand | null>(null)
  now.current = hand
  const opts = useRef({ takes, onDrop })
  opts.current = { takes, onDrop }

  const overAt = useCallback((letter: string, x: number, y: number) => {
    const i = spreadAt(x, y)
    return i !== null && opts.current.takes(letter, i) ? i : null
  }, [])

  const follow = useCallback(
    (x: number, y: number) => {
      setHand((h) => (!h || h.back ? h : { ...h, x, y, over: overAt(h.letter, x, y) }))
    },
    [overAt],
  )

  /** Let go where the pointer is (`at`): onto the spread there, or back to the row; no `at`: back. */
  const release = useCallback(
    (at: { x: number; y: number } | null) => {
      const h = now.current
      if (!h || h.back) return
      const over = at ? overAt(h.letter, at.x, at.y) : null
      if (over !== null) {
        setHand(null)
        opts.current.onDrop(h.letter, over)
        return
      }
      const src = paperOfMaster(h.letter)
      setHand(src ? { ...h, over: null, back: boxOf(src) } : null)
    },
    [overAt],
  )

  /** A press on master `letter`'s picture: a carry once it has moved 3 px. */
  const press = useCallback(
    (e: { clientX: number; clientY: number; pointerId: number; button: number }, letter: string) => {
      if (e.button !== 0 || now.current) return
      const x0 = e.clientX
      const y0 = e.clientY
      let active = false
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return
        if (!active) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < THRESHOLD) return
          active = true
          setHand({ letter, x: m.clientX, y: m.clientY, over: overAt(letter, m.clientX, m.clientY), back: null })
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
    [overAt, follow, release],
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

  // a scenario's start: held over its spread once the book stands; the pointer takes it on, a click drops it
  const held = useRef(start)
  useEffect(() => {
    const s = held.current
    if (!s) return
    let raf = 0
    let tries = 0
    const place = () => {
      const cell = [...document.querySelectorAll(SPREADS)].find((c) => c.getAttribute("aria-label")?.startsWith(`Pages ${s.pages}`))
      const paper = cell?.querySelector(".pk-fp-paper")
      if (!cell || !paper || !paperOfMaster(s.letter)) {
        tries += 1
        if (tries < 60) raf = requestAnimationFrame(place)
        return
      }
      const b = boxOf(paper)
      const x = b.x + b.width * s.at.x
      const y = b.y + b.height * s.at.y
      setHand({ letter: s.letter, x, y, over: overAt(s.letter, x, y), back: null })
    }
    raf = requestAnimationFrame(place)
    return () => cancelAnimationFrame(raf)
  }, [overAt])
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

  /** The way back is over: the master is itself again in the row. */
  const settled = useCallback(() => {
    held.current = undefined
    setHand(null)
  }, [])

  return { hand, press, settled }
}
