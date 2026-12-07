import { createElement, Fragment, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { TableStatus } from "../../frame/Table/Table"
import type { CarriedBox } from "../Carried/Carried"

/* Photos in the pointer's hand on a spread in Arrange (spec rd-book 4.3, hand-off 4.3): from the tray (a tile, or
   the tiles picked) or from a frame; onto a frame (the tray's photo takes it, a frame's photo swaps), or a frame's
   photo onto the tray (taken out). Dragging starts after 4 px; before that a click is a click. A drop on nothing,
   Esc or a lost pointer: what is carried goes back to its source in 240 ms and nothing changes. The source keeps
   its place faint; the frame under the pointer is lit; the status line says what the hand may do. Kit only:
   the places on pages, between spreads and the cover are B6's. */

/** Where what is carried comes from: tray photos by id (first on top), or the photo of frame `frame` (the
 *  spread's frame index, `data-slot`). */
export type CarryFrom = { kind: "tray"; ids: readonly string[] } | { kind: "frame"; frame: number }

/** Where it may go: a frame of the spread on the table, or the tray (a frame's photo only). */
export type CarryTarget = { kind: "frame"; frame: number } | { kind: "tray" }

/** A place off the spread that takes a tray photo (the Cover stage's endpaper sheet, rd-cover C10): its element,
 *  the status line's sentence while a tray photo is carried, and the drop on it. */
export interface CarryPlace {
  selector: string
  sentence: ReactNode
  onDrop: (ids: readonly string[]) => void
}

/** What the pointer is over: a target, or the `place`. */
type Aim = CarryTarget | { kind: "place" }

/** A scenario's start: something carried, held still over frame `over` (or the `place`) at `at` (fractions of its
 *  box; the middle by default), as though the pointer were there. The real pointer takes it on; a click drops it. */
export interface CarryStart {
  from: CarryFrom
  over: number | "place"
  at?: { x: number; y: number }
}

/** What the hand holds now. */
export interface Hand {
  from: CarryFrom
  photos: readonly { src: string }[]
  x: number
  y: number
  width: number
  height: number
  grow: number
  target: Aim | null
  /** Going back to its source (the box it flies to). */
  back: CarriedBox | null
}

export interface CarryOptions {
  /** The photographs of a source: their files, first on top, and the first one's width over height. */
  photosOf: (from: CarryFrom) => { photos: readonly { src: string }[]; ratio: number } | null
  /** The hand takes something: nothing stays selected (the photo bar is away). */
  onLift: () => void
  /** Dropped on a place that takes it. */
  onDrop: (from: CarryFrom, target: CarryTarget) => void
  /** A place off the spread that takes a tray photo, if any. */
  place?: CarryPlace
}

/** Movement before a press becomes a carry (spec 4.3). */
const THRESHOLD = 4
/** The carried photo's width: the source's, inside these (hand-off 4.3). */
const MIN_W = 110
const MAX_W = 168
/** How long the status line takes to leave (rd-frame 4.1, `--t-move`). */
const OUT_MS = 240

/** The status line's three sentences (hand-off 4.3; rd-frame's sample line for a frame's photo). */
export const FROM_TRAY = "Drop on a photo to take its place, or on the white of a page to add it"
export const FROM_FRAME = "Drop on another photo to swap them, or on the tray to take it out"
const inHand = (n: number): ReactNode =>
  createElement(
    Fragment,
    null,
    createElement("b", null, `${String(n)} photos`),
    " in hand. Drop on a frame, a spread, or between two spreads",
  )
const sentence = (from: CarryFrom, place: CarryPlace | undefined): ReactNode =>
  from.kind === "frame" ? FROM_FRAME : place ? place.sentence : from.ids.length > 1 ? inHand(from.ids.length) : FROM_TRAY

const PAPER = ".pk-ontable-paper"
const slotEl = (frame: number) =>
  document.querySelector<HTMLElement>(`${PAPER} .pk-slot[data-slot="${String(frame)}"]`)
/** The element of a frame aimed at, or of the place. */
const aimEl = (aim: number | "place" | null, selector: string | undefined) =>
  aim === "place" ? (selector ? document.querySelector<HTMLElement>(selector) : null) : aim === null ? null : slotEl(aim)
const boxOf = (el: Element): CarriedBox => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

/** The source's element: the frame, or the tray tile of the first photo in the hand (by its file). */
function sourceEl(from: CarryFrom, first: { src: string } | undefined) {
  if (from.kind === "frame") return slotEl(from.frame)
  if (!first) return null
  return document
    .querySelector(`.pk-tray-strip [role="row"] img[src="${CSS.escape(first.src)}"]`)
    ?.closest<HTMLElement>('[role="row"]') ?? null
}

/** What lies under the pointer for this hand. */
function targetAt(x: number, y: number, from: CarryFrom, place: CarryPlace | undefined): Aim | null {
  const el = document.elementFromPoint(x, y)
  if (!el) return null
  if (place && from.kind === "tray" && el.closest(place.selector)) return { kind: "place" }
  const slot = el.closest<HTMLElement>(`${PAPER} .pk-slot`)
  if (slot) {
    const frame = Number(slot.dataset.slot)
    return from.kind === "frame" && from.frame === frame ? null : { kind: "frame", frame }
  }
  if (from.kind === "frame" && el.closest(".pk-frame-tray")) return { kind: "tray" }
  return null
}

const sameTarget = (a: Aim | null, b: Aim | null) =>
  a === b || (a?.kind === "frame" && b?.kind === "frame" ? a.frame === b.frame : a?.kind === b?.kind)

/** The carried photo's box for a source box and the photo's proportions. */
function lifted(source: CarriedBox, ratio: number) {
  const width = Math.min(Math.max(source.width, MIN_W), MAX_W)
  return { width, height: width / ratio, grow: Math.min(Math.max(source.width / width, 0.6), 1.6) }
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

export function useCarry(start: CarryStart | undefined, { photosOf, onLift, onDrop, place }: CarryOptions) {
  const [hand, setHand] = useState<Hand | null>(null)
  const [status, setStatus] = useState<(TableStatus & { id: number }) | null>(null)
  const now = useRef<Hand | null>(null)
  now.current = hand
  const opts = useRef({ photosOf, onLift, onDrop, place })
  opts.current = { photosOf, onLift, onDrop, place }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const lift = useCallback((from: CarryFrom, source: Element, x: number, y: number, held: Aim | null) => {
    const what = opts.current.photosOf(from)
    if (!what) return false
    opts.current.onLift()
    const box = lifted(boxOf(source), what.ratio)
    const p = opts.current.place
    setHand({ from, photos: what.photos, x, y, ...box, target: held ?? targetAt(x, y, from, p), back: null })
    clearTimeout(timer.current)
    setStatus((s) => ({ text: sentence(from, p), id: (s?.id ?? 0) + 1 }))
    return true
  }, [])

  const statusOut = useCallback(() => {
    setStatus((s) => (s ? { ...s, out: true } : s))
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), still ? 0 : OUT_MS)
  }, [])

  const follow = useCallback((x: number, y: number) => {
    setHand((h) => {
      if (!h || h.back) return h
      const target = targetAt(x, y, h.from, opts.current.place)
      return { ...h, x, y, target: sameTarget(target, h.target) ? h.target : target }
    })
  }, [])

  /** Let go where the pointer is (`at`): onto what lies there, or back to the source; no `at`: back. */
  const release = useCallback(
    (at: { x: number; y: number } | null) => {
      const h = now.current
      if (!h || h.back) return
      statusOut()
      const p = opts.current.place
      const target = at ? targetAt(at.x, at.y, h.from, p) : null
      if (target) {
        setHand(null)
        if (target.kind !== "place") opts.current.onDrop(h.from, target)
        else if (p && h.from.kind === "tray") p.onDrop(h.from.ids)
        return
      }
      const src = sourceEl(h.from, h.photos[0])
      if (!src) {
        setHand(null)
        return
      }
      setHand({ ...h, target: null, back: boxOf(src) })
    },
    [statusOut],
  )

  /** A press on a source: a carry once it has moved 4 px. */
  const press = useCallback(
    (e: { clientX: number; clientY: number; pointerId: number; button: number }, from: CarryFrom, source: Element) => {
      if (e.button !== 0 || now.current) return
      const x0 = e.clientX
      const y0 = e.clientY
      let active = false
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) return
        if (!active) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < THRESHOLD) return
          active = lift(from, source, m.clientX, m.clientY, null)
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

  // the source faint, the frame (or the place) under the pointer lit (the spread's slots are the paper's own)
  const sourceFrame = hand?.from.kind === "frame" ? hand.from.frame : null
  const aim = hand?.target
  const targetFrame = aim?.kind === "frame" ? aim.frame : aim?.kind === "place" ? "place" : null
  const placeSel = place?.selector
  useLayoutEffect(() => {
    const src = sourceFrame === null ? null : slotEl(sourceFrame)
    const tgt = aimEl(targetFrame, placeSel)
    src?.setAttribute("data-source", "")
    tgt?.setAttribute("data-target", "")
    return () => {
      src?.removeAttribute("data-source")
      tgt?.removeAttribute("data-target")
    }
  }, [sourceFrame, targetFrame, placeSel])

  // a scenario's start: held over its frame once the paper stands; the pointer takes it on, a click drops it
  const held = useRef(start)
  useEffect(() => {
    const s = held.current
    if (!s) return
    let raf = 0
    const tries = { n: 0 }
    const place = () => {
      const over = aimEl(s.over, opts.current.place?.selector)
      const src = sourceEl(s.from, opts.current.photosOf(s.from)?.photos[0])
      if (!over || !src) {
        tries.n += 1
        if (tries.n < 60) raf = requestAnimationFrame(place)
        return
      }
      const b = boxOf(over)
      const at = s.at ?? { x: 0.5, y: 0.5 }
      const held: Aim = s.over === "place" ? { kind: "place" } : { kind: "frame", frame: s.over }
      lift(s.from, src, b.x + b.width * at.x, b.y + b.height * at.y, held)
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

  /** The way back is over: the source is itself again. */
  const settled = useCallback(() => {
    held.current = undefined
    setHand(null)
  }, [])

  return { hand, status, press, settled }
}
