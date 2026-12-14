import { createElement, Fragment, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { TableStatus } from "../../frame/Table/Table"
import { toneOf } from "../../frame/demo/sampleBook"
import type { CarriedBox, CarriedPhoto } from "../Carried/Carried"
import { type Gap, gapAt, type PageSide } from "./dropPlaces"

/* Photos in the pointer's hand on a spread in Arrange (spec rd-book 4.3, hand-off 4.3): from the tray (a tile, or
   the tiles picked) or from a frame; onto a frame (the tray's photo takes it, a frame's photo swaps), or a frame's
   photo onto the tray (taken out). Dragging starts after 4 px; before that a click is a click. A drop on nothing,
   Esc or a lost pointer: what is carried goes back to its source in 240 ms and nothing changes. The source keeps
   its place faint; the frame under the pointer is lit; the status line says what the hand may do. Tray photos also
   go to the white of a page (on the table or in the whole book), into a gap of the whole book, onto the cover; a
   full spread takes none (B6, `dropPlaces.ts`). Kit only. */

/** Where what is carried comes from: tray photos by id (first on top), or the photo of frame `frame` (the
 *  spread's frame index, `data-slot`). */
export type CarryFrom = { kind: "tray"; ids: readonly string[] } | { kind: "frame"; frame: number }

/** A spread: the one on the table, or the whole book's spread by index. */
export type SpreadAt = "table" | number

/** Where it may go: a frame of the spread on the table, or the tray (a frame's photo only); tray photos also to a
 *  white page, a gap of the whole book or the cover. `full`: over a spread that holds 6 photos; no mark, and a drop
 *  there goes back (its toast is the demo's). */
export type CarryTarget =
  | { kind: "frame"; frame: number }
  | { kind: "tray" }
  | { kind: "page"; where: SpreadAt; side: PageSide }
  | ({ kind: "gap" } & Gap)
  | { kind: "cover" }
  | { kind: "full"; where: SpreadAt }

/** A place off the spread that takes a tray photo (the Cover stage's endpaper sheet, rd-cover C10): its element,
 *  the status line's sentence while a tray photo is carried, and the drop on it. */
export interface CarryPlace {
  selector: string
  sentence: ReactNode
  onDrop: (ids: readonly string[]) => void
}

/** What the pointer is over: a target, or the `place`. */
export type Aim = CarryTarget | { kind: "place" }

/** A scenario's start: something carried, held still over frame `over` (or the `place`, or the element `box`
 *  selects) at `at` (fractions of its box; the middle by default), as though the pointer were there. Over a `box`
 *  the target is what lies there once the drop places stand. The real pointer takes it on; a click drops it. */
export interface CarryStart {
  from: CarryFrom
  over: number | "place" | { box: string }
  at?: { x: number; y: number }
}

/** What the hand holds now. */
export interface Hand {
  from: CarryFrom
  /** The sample's photos, each with its tone (`toneOf`): the print's ground while its picture is on its way. */
  photos: readonly CarriedPhoto[]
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
const COVER = '.pk-fp-cell[data-kind="cover"] .pk-fp-paper'
const slotSel = (frame: number) => `${PAPER} .pk-slot[data-slot="${String(frame)}"]`
const slotEl = (frame: number) => document.querySelector<HTMLElement>(slotSel(frame))
/** The spread on the table, or the whole book's cell of spread `i` (the cover and the front endpaper come first). */
const spreadSel = (where: SpreadAt) => (where === "table" ? PAPER : `.pk-fp-grid > :nth-child(${String(where + 3)})`)
/** Which spread an element of a spread's paper is in. */
function whereOf(el: Element): SpreadAt {
  if (el.closest(PAPER)) return "table"
  const cell = el.closest(".pk-fp-cell")
  return cell?.parentElement ? Array.from(cell.parentElement.children).indexOf(cell) - 2 : -1
}
/** The element a target lights (`data-target`), as a selector: a frame, the place, a white page, the cover. */
function litSel(aim: Aim, place: string | undefined): string | null {
  switch (aim.kind) {
    case "frame":
      return slotSel(aim.frame)
    case "place":
      return place ?? null
    case "page":
      return `${spreadSel(aim.where)} .pk-pagedrop[data-page="${aim.side}"]`
    case "cover":
      return COVER
    default:
      return null
  }
}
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
  if (from.kind === "tray") {
    if (place && el.closest(place.selector)) return { kind: "place" }
    const page = el.closest<HTMLElement>(".pk-pagedrop")
    if (page) return { kind: "page", where: whereOf(page), side: page.dataset.page === "R" ? "R" : "L" }
  }
  const slot = el.closest<HTMLElement>(`${PAPER} .pk-slot`)
  if (slot) {
    const frame = Number(slot.dataset.slot)
    return from.kind === "frame" && from.frame === frame ? null : { kind: "frame", frame }
  }
  if (from.kind === "frame") return el.closest(".pk-frame-tray") ? { kind: "tray" } : null
  const full = el.closest(".pk-spread[data-full]")
  if (full) return { kind: "full", where: whereOf(full) }
  if (el.closest(COVER)) return { kind: "cover" }
  const book = el.closest(".pk-flatplan")
  const grid = book && !el.closest(".pk-fp-paper") ? book.querySelector<HTMLElement>(".pk-fp-grid") : null
  const gap = grid ? gapAt(grid, x, y) : null
  return gap ? { kind: "gap", ...gap } : null
}

const keyOf = (a: Aim | null) => (a ? JSON.stringify(a) : "")
const sameTarget = (a: Aim | null, b: Aim | null) => keyOf(a) === keyOf(b)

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
    const photos = what.photos.map((p) => ({ ...p, tone: toneOf(p.src) }))
    setHand({ from, photos, x, y, ...box, target: held ?? targetAt(x, y, from, p), back: null })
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
      if (target && target.kind !== "full") {
        setHand(null)
        if (target.kind !== "place") opts.current.onDrop(h.from, target)
        else if (p && h.from.kind === "tray") p.onDrop(h.from.ids)
        return
      }
      // a full spread refuses: the demo says why, and what is carried goes back
      if (target) opts.current.onDrop(h.from, target)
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

  // the source faint, the place under the pointer lit (a frame, the place, a white page, the cover)
  const sourceFrame = hand?.from.kind === "frame" ? hand.from.frame : null
  const placeSel = place?.selector
  const lit = hand?.target ? litSel(hand.target, placeSel) : null
  useLayoutEffect(() => {
    const src = sourceFrame === null ? null : slotEl(sourceFrame)
    const tgt = lit ? document.querySelector(lit) : null
    src?.setAttribute("data-source", "")
    tgt?.setAttribute("data-target", "")
    return () => {
      src?.removeAttribute("data-source")
      tgt?.removeAttribute("data-target")
    }
  }, [sourceFrame, lit])

  // a scenario's start: held over its frame once the paper stands; the pointer takes it on, a click drops it
  const held = useRef(start)
  useEffect(() => {
    const s = held.current
    if (!s) return
    let raf = 0
    const tries = { n: 0 }
    const place = () => {
      const sel = opts.current.place?.selector
      const over =
        typeof s.over === "number"
          ? slotEl(s.over)
          : s.over === "place"
            ? sel
              ? document.querySelector<HTMLElement>(sel)
              : null
            : document.querySelector<HTMLElement>(s.over.box)
      const src = sourceEl(s.from, opts.current.photosOf(s.from)?.photos[0])
      if (!over || !src) {
        tries.n += 1
        if (tries.n < 60) raf = requestAnimationFrame(place)
        return
      }
      const b = boxOf(over)
      const at = s.at ?? { x: 0.5, y: 0.5 }
      const x = b.x + b.width * at.x
      const y = b.y + b.height * at.y
      const aim: Aim | null =
        typeof s.over === "number" ? { kind: "frame", frame: s.over } : s.over === "place" ? { kind: "place" } : null
      lift(s.from, src, x, y, aim)
      // over a box: what lies there once the drop places the hand brings stand
      if (!aim)
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => follow(x, y))
        })
    }
    raf = requestAnimationFrame(place)
    return () => cancelAnimationFrame(raf)
  }, [lift, follow])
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
