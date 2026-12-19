// The shelf's state, shared by the modules `mountShelf` is made of (shelf.ts): the page's parts, the books made so
// far, the form and the measured box, the pointer's and the timers'. One object, written and read where the demo's
// closure wrote and read its variables, so every number and every order is the demo's.
import { POSES, type Book3D } from "./book3d"
import { displaySpineCm, spineWidthCm, type Book } from "./engine"
import type { ShelfMap } from "./map"
import type { SiteRoot } from "./root"
import type { RowPlaces } from "./row"
import type { ShelfOptions } from "./shelf"

export type Timer = ReturnType<typeof setTimeout>
// a place in the row or the strip (x, w); in the pile a lying book's place is up and down (y, h)
export type Slot = { x: number; w: number; y?: number; h?: number }
export type Item = Book3D & {
  slot?: Slot
  spineRy?: number
  busy?: boolean
  timers?: Timer[]
  open?: { hinge: number; extent: number; lean: number; cover: number; k: number; Wk: number }
}
// "row" in a wide box, "strip" in an upright phone's, "pile" in an upright tablet's. (The book being read, the
// demo's `reading`, which stills the shelf, is item H4's.)
export type Mode = "row" | "strip" | "pile"
export type Rack = { top: number; bottom: number; h: number }
export type Geo = {
  W: number
  H: number
  top: number
  bottom: number
  h: number
  bare: number
  rack: Rack
  /** A long row: its places and where its start stands (x of the first place's left edge). */
  row?: RowPlaces & { x: number }
  ground?: number
  cm?: number
  label?: { left: number; width: number } | null
  strip?: { x0: number; slot: number; top: number; h: number; ground: number }
  hand?: { x: number; y: number; ry: number }
}
export type Cam = { P: number; ox: number; oy: number }
export type Tuned = "x" | "y" | "z" | "ry" | "sc"
// (a book brought to hand keeps its place's left edge; the wheel asks for a start; Home and End for an end)
export type Pin = { i: number; left: number } | { x: number } | "start" | "end" | null
export type Drag = { x: number; y: number; lx: number; ly: number; t: number; scrub: boolean; id: number; timer?: Timer }

export const rad = (d: number) => (d * Math.PI) / 180
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export const HAND = 1.12 // scale of the book in hand, in the row
export const ROW_P = 5600 // camera distance for the row
// open in the hand: the block turns a little towards you, the cover leans out between these two angles
export const OPEN = { ry: 10, leanMin: 56, leanMax: 74, fan: -0.3 } // the turned leaves close up towards their free edge
export const RAISE = 18 // strip: how far the chosen spine stands above the others
export const RACK_TOP = RAISE + 8 // room above the tallest spine for it to rise into
// on a phone the open book is held as a steeper V, so both pages stay on the screen
export const PILE_OPEN = { ry: -36, cover: 108, fan: 0.8 }
export const HAND_FAST: Record<Tuned, [number, number]> = { x: [760, 50], y: [760, 50], z: [720, 48], ry: [680, 47], sc: [720, 48] } // a swap is done in under 200 ms

/** The page's parts the shelf draws into (`pageMarkup`), and the ones it makes itself. */
export interface ShelfDom {
  room: HTMLElement
  stage: HTMLElement
  handStage: HTMLElement
  outStage: HTMLElement
  rack: HTMLElement
  rackHint: HTMLElement
  top: HTMLElement
  who: HTMLElement
  countEl: HTMLElement
  foot: HTMLElement
  hits: HTMLElement
  shadows: HTMLElement
  labelEl: HTMLElement
  labelIn: HTMLElement
  hintEl: HTMLElement
  openBtn: HTMLButtonElement
  // the credits sheet and its two buttons: absent on a page written with `credits: false`
  sheet: HTMLElement | null
  creditsBtn: HTMLButtonElement | null
  creditsX: HTMLButtonElement | null
  /** A phone's band for the map, under the strip. */
  band: HTMLElement
  washEls: HTMLElement[]
  /** One button per book, hidden until its book is made. */
  hitEls: HTMLButtonElement[]
  /** Strip: the book that faces you has a button of its own, first in the tab order. */
  handHit: HTMLButtonElement
}

export interface ShelfCtx {
  readonly opts: ShelfOptions
  readonly books: Book[]
  readonly host: HTMLElement
  readonly app: HTMLElement
  readonly root: SiteRoot
  readonly dom: ShelfDom
  readonly q: <T extends HTMLElement = HTMLElement>(sel: string) => T
  readonly REDUCED: boolean
  readonly coarse: boolean
  readonly timers: Set<Timer>
  readonly off: (() => void)[]
  dead: boolean
  /* books */
  // A book's object is made when it is wanted: every one in a row that fits, in the strip and in the pile; in a long
  // row only those in sight (spec rd-shelf 2, `_shelf-row.js` `seen`), each removed `GONE_MS` after it has left.
  readonly items: (Item | undefined)[]
  // spines are drawn thicker than the printed book would be, so a title can be read on them; thickness still follows
  // page count (Book3D's own sum, known before the object is made)
  readonly spineCm: number[]
  readonly size: { cm: number; pad: number }
  readonly fresh: Set<number> // made since the last layout: they start where the row stood before it
  readonly goneTimers: Map<number, Timer>
  // strip: the book that faces you is an object of its own (its spine stays in the row), made when first wanted
  readonly hands: Map<number, Item>
  readonly tune0: Map<Item, Record<Tuned, [number, number]>>
  /* page furniture */
  wideMap: ShelfMap | null
  phoneMap: ShelfMap | null
  washOn: number
  labelTimer: Timer | undefined
  /* layout */
  sel: number // index of the book in hand
  mode: Mode
  ajar: boolean
  geo: Geo | null
  // strip: the row scrolls (in whole spines) when the books do not fit across the box
  readonly strip: { scroll: number; max: number; slot: number; side: number; t: number; timer: Timer | undefined; hintH: number }
  // The demo keeps the hint's "seen" for the browser's session; the kit writes nothing (spec rd-shelf 2), so the
  // hint is seen once per shelf, and every scenario opens as a first visit does.
  hintSeen: boolean
  // A long row is not fitted: it starts where the last layout left it (`rowX`), or where `pin` asks.
  rowX: number | null
  pin: Pin
  /* choosing a book */
  outgoing: Item | null
  outTimer: Timer | undefined
  readonly warmed: Set<string>
  /* pointer */
  ajarTimer: Timer | undefined
  closeTimer: Timer | undefined
  idleTimer: Timer | undefined
  drag: Drag | null
  press: { id: number; x: number; y: number; far: boolean } | null
  slide: { id: number; lx: number; ly: number } | null
  quiet: { x: number | null; y: number | null; until: number } | null
  readonly last: { x: number | null; y: number | null }
  suppressClick: number
  readonly hitKey: WeakMap<HTMLElement, string>
  /* credits */
  openCredits: () => void
  closeCredits: () => void
}

function makeDom(app: HTMLElement, q: ShelfCtx["q"], books: Book[]): ShelfDom {
  const hits = q(".ps-hits")
  const band = document.createElement("div")
  band.className = "ps-map-band"
  const hitEls = books.map((_, i) => {
    const b = document.createElement("button")
    b.className = "ps-hit"
    b.type = "button"
    b.hidden = true // until its book is made
    b.dataset.i = String(i)
    hits.append(b)
    return b
  })
  const handHit = document.createElement("button")
  handHit.className = "ps-hit is-hand"
  handHit.type = "button"
  handHit.dataset.i = "hand"
  return {
    room: q(".ps-room"),
    stage: q(".ps-b3d-stage:not(.ps-hand):not(.ps-hand-out)"),
    handStage: q(".ps-hand"),
    outStage: q(".ps-hand-out"),
    rack: q(".ps-rack"),
    rackHint: q(".ps-rack-hint"),
    top: q(".ps-top"),
    who: q(".ps-who"),
    countEl: q(".ps-count"),
    foot: q(".ps-foot"),
    hits,
    shadows: q(".ps-b3d-shadows"),
    labelEl: q(".ps-label"),
    labelIn: q(".ps-label-in"),
    hintEl: q(".ps-hint"),
    openBtn: q<HTMLButtonElement>(".ps-open"),
    sheet: app.querySelector<HTMLElement>(".ps-sheet"),
    creditsBtn: app.querySelector<HTMLButtonElement>(".ps-credits-btn"),
    creditsX: app.querySelector<HTMLButtonElement>(".ps-credits-x"),
    band,
    washEls: [...app.querySelectorAll<HTMLElement>(".ps-wash i")],
    hitEls,
    handHit,
  }
}

/** The shelf's state for a page that has books (`pageMarkup` already in `app`). */
export function makeCtx(host: HTMLElement, app: HTMLElement, root: SiteRoot, opts: ShelfOptions): ShelfCtx {
  const { books } = opts
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector<T>(sel) as T
  const dom = makeDom(app, q, books)
  return {
    opts,
    books,
    host,
    app,
    root,
    dom,
    q,
    REDUCED: matchMedia("(prefers-reduced-motion: reduce)").matches,
    coarse: matchMedia("(pointer: coarse)").matches,
    timers: new Set(),
    off: [],
    dead: false,
    items: books.map(() => undefined),
    spineCm: books.map((b) => Math.max(displaySpineCm(b), spineWidthCm({ ...b, pageCount: b.pageCount || b.spreads.length * 2 }))),
    size: { cm: 0, pad: 0 },
    fresh: new Set(),
    goneTimers: new Map(),
    hands: new Map(),
    tune0: new Map(),
    wideMap: null,
    phoneMap: null,
    washOn: 0,
    labelTimer: undefined,
    sel: -1,
    mode: "row",
    ajar: false,
    geo: null,
    strip: { scroll: 0, max: 0, slot: 44, side: 4, t: 0, timer: undefined, hintH: 34 },
    hintSeen: false,
    rowX: null,
    pin: null,
    outgoing: null,
    outTimer: undefined,
    warmed: new Set(),
    ajarTimer: undefined,
    closeTimer: undefined,
    idleTimer: undefined,
    drag: null,
    press: null,
    slide: null,
    quiet: null,
    last: { x: null, y: null },
    suppressClick: 0,
    hitKey: new WeakMap(),
    openCredits: () => {},
    closeCredits: () => {},
  }
}

export const sheetOpen = (c: ShelfCtx) => !!c.dom.sheet && !c.dom.sheet.hidden

/** A timer the shelf clears when it goes. */
export function after(c: ShelfCtx, fn: () => void, ms: number) {
  const t = setTimeout(() => {
    c.timers.delete(t)
    fn()
  }, ms)
  c.timers.add(t)
  return t
}

/** A listener the shelf removes when it goes. */
export function listen<K extends keyof HTMLElementEventMap>(c: ShelfCtx, el: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) {
  el.addEventListener(ev, fn, o)
  c.off.push(() => el.removeEventListener(ev, fn, o))
}

// the angle the book in hand faces you at, in the form the shelf has now
export const face = (c: ShelfCtx) => (c.mode === "row" ? POSES.facing.ry : c.mode === "strip" ? 13 : 16)

export function facingWidth(it: Item, ry: number) {
  return it.W * Math.cos(rad(ry)) + it.T * Math.sin(rad(ry))
}

// a pointer's place in the root's own pixels
export function local(c: ShelfCtx, e: { clientX: number; clientY: number }) {
  const a = c.app.getBoundingClientRect()
  const s = a.width / (c.app.clientWidth || 1) || 1
  return { x: (e.clientX - a.left) / s, y: (e.clientY - a.top) / s }
}
