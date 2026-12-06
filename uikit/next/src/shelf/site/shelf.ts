// The shelf: a row of books you can run your hand along, pull out and thumb through. Port of the Studio's
// shelf/app.js (the markup of shelf/index.html), every number unchanged, in its wide form: the row, where the book in
// hand stands in the row and every book is made smaller until all fit (spec rd-shelf 4.2, "while byW ≥ 0.75 × byH
// the demo's layout is untouched"). The box rule (spec rd-shelf 2): the shelf is drawn in its root, never in the
// window; it reads the root's box, hears keys on the root and writes no address.
// Slots for later items: the strip and the pile of a phone and an upright tablet (H3, `decideMode`), the reader
// (H4, `onOpen`), the long row and its map (H6, H7), the sentences of one book, no books and a lost link (H5).
import "./engine.css"
import "./book3d.css"
import "./shelf.css"
import { Book3D, onFrame, POSES, renderViewSide, setCamera } from "./book3d"
import { logo } from "./brand"
import { displaySpineCm, type Book, type PhotosById } from "./engine"
import { siteRoot } from "./root"

export interface ShelfOwner {
  name: string
  line: string
}

/** One series' credit, as the sample library holds it (the fields the credits sheet reads). */
export interface ShelfSeries {
  photographer?: { name: string; profileUrl?: string } | string
  licence?: string
  photos?: { author?: string; pageUrl?: string; licence?: string }[]
}

/** Where a scenario starts the shelf (spec rd-shelf 2: a link is a state the scenario gives). */
export interface ShelfStart {
  /** The link's book, as the demo names it (`#japan-in-the-rain`), or its slug. */
  link?: string
  /** The keyboard is moving between the books and this one has the ring (index on the shelf). */
  focus?: number
  /** The photo credits sheet is open. */
  credits?: boolean
}

export interface ShelfOptions {
  books: Book[]
  owner: ShelfOwner
  photosById: PhotosById
  seriesBySlug: Record<string, ShelfSeries | undefined>
  creditOf: (book: Book) => string
  start?: ShelfStart
  /** `loading`: the shelf is not whole yet, so nothing but the paper is shown (spec rd-shelf SH20). */
  hold?: "loading"
  /** Where "Make your own" leads. */
  makeHref?: string
  /** The book is opened at a view (the reader is item H4's; until then the shelf only says it was asked). */
  onOpen?: (book: Book, view: number) => void
}

export interface Shelf {
  readonly sel: number
  select: (i: number, o?: { instant?: boolean }) => void
  destroy: () => void
}

type Slot = { x: number; w: number }
type Item = Book3D & {
  slot?: Slot
  spineRy?: number
  busy?: boolean
  timers?: ReturnType<typeof setTimeout>[]
  open?: { hinge: number; extent: number; lean: number; cover: number; k: number; Wk: number }
}

const SVG_OPEN =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const SVG_X =
  '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
const MARKUP = `
  <div class="ps-wash" aria-hidden="true"><i></i><i></i></div>
  <header class="ps-top">
    <div class="ps-who"><h1 class="ps-who-name"></h1><p class="ps-who-line"></p></div>
    <p class="ps-count"></p>
  </header>
  <main class="ps-room" aria-label="Shelf"></main>
  <div class="ps-hits"></div>
  <section class="ps-label" aria-live="polite">
    <div class="ps-label-in is-out">
      <div class="ps-label-text"><h2 class="ps-label-title"></h2><p class="ps-label-meta"></p><p class="ps-label-note"></p></div>
      <div class="ps-label-act"><button class="ps-btn ps-btn-ink ps-open" type="button">Open${SVG_OPEN}</button><p class="ps-hint"></p></div>
    </div>
  </section>
  <footer class="ps-foot">
    <p class="ps-made"><span class="ps-made-t"><span class="ps-w-xs-hide">Made with</span><span class="ps-made-logo">${logo("15px")}</span></span><button class="ps-link ps-credits-btn" type="button" aria-label="Photo credits"><span class="ps-w-wide">Photo credits</span><span class="ps-w-narrow">Credits</span></button></p>
    <a class="ps-btn ps-btn-yellow ps-make">Make your own</a>
  </footer>
  <div class="ps-b3d-shadows" aria-hidden="true"></div>
  <div class="ps-b3d-stage" aria-hidden="true"></div>
  <div class="ps-sheet" hidden>
    <div class="ps-sheet-in" role="dialog" aria-labelledby="ps-credits-h">
      <div class="ps-sheet-head"><h2 id="ps-credits-h">Photo credits</h2><button class="ps-icon ps-credits-x" type="button" aria-label="Close">${SVG_X}</button></div>
      <p class="ps-sheet-lead">Nora Vale is not a real person. The photographs in these books are by the people below, used under their licences and cropped to fit the pages.</p>
      <ul class="ps-sheet-list"></ul>
    </div>
  </div>`

const rad = (d: number) => (d * Math.PI) / 180
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** A link is named after the book as its reader knows it: "Japan, in the rain" is `japan-in-the-rain`. */
export const linkOf = (book: Book) =>
  String(book.title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || book.slug

const HAND = 1.12 // scale of the book in hand, in the row
const ROW_P = 5600 // camera distance for the row
// open in the hand: the block turns a little towards you, the cover leans out between these two angles
const OPEN = { ry: 10, leanMin: 56, leanMax: 74, fan: -0.3 } // the turned leaves close up towards their free edge

/** Build the shelf into `host` (which becomes the site's root `.pk-site`). */
export function mountShelf(host: HTMLElement, opts: ShelfOptions): Shelf {
  const { books, owner, photosById, creditOf } = opts
  const root = siteRoot(host)
  // the demo's `.app`: it fills the root, takes the keys and holds everything the shelf draws
  const app = document.createElement("div")
  app.className = "ps-app"
  app.tabIndex = -1
  app.innerHTML = MARKUP
  host.append(app)
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector<T>(sel) as T
  const room = q(".ps-room"),
    stage = q(".ps-b3d-stage"),
    hits = q(".ps-hits"),
    shadows = q(".ps-b3d-shadows"),
    labelEl = q(".ps-label"),
    labelIn = q(".ps-label-in"),
    hintEl = q(".ps-hint"),
    openBtn = q<HTMLButtonElement>(".ps-open"),
    sheet = q(".ps-sheet"),
    creditsBtn = q<HTMLButtonElement>(".ps-credits-btn"),
    creditsX = q<HTMLButtonElement>(".ps-credits-x")
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches
  const coarse = matchMedia("(pointer: coarse)").matches
  // a line of facts: each one its own span, kept apart by a gap (no dot between them)
  const facts = (node: HTMLElement, list: (string | number)[]) =>
    node.replaceChildren(...list.map((t) => Object.assign(document.createElement("span"), { textContent: String(t) })))
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const after = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      timers.delete(t)
      fn()
    }, ms)
    timers.add(t)
    return t
  }
  const off: (() => void)[] = []
  const listen = <K extends keyof HTMLElementEventMap>(el: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
    el.addEventListener(ev, fn, o)
    off.push(() => el.removeEventListener(ev, fn, o))
  }
  let dead = false

  /* ───────────────────────── books ───────────────────────── */

  const items: Item[] = books.map(
    // spines are drawn thicker than the printed book would be, so a title can be read on them; thickness still follows page count
    (book) => new Book3D({ book, photosById, author: owner.name, credit: creditOf(book), shadowLayer: shadows, minSpineCm: displaySpineCm(book), pagesToShow: 12 }),
  )
  for (const it of items) stage.append(it.el)

  /* ───────────────────────── page furniture ───────────────────────── */

  const make = q<HTMLAnchorElement>(".ps-make")
  if (opts.makeHref) make.href = opts.makeHref
  q(".ps-who-name").textContent = owner.name
  q(".ps-who-line").textContent = owner.line
  {
    const years = books.map((b) => +b.year).filter(Boolean)
    const y0 = Math.min(...years),
      y1 = Math.max(...years)
    facts(q(".ps-count"), [`${books.length} ${books.length === 1 ? "book" : "books"}`, y0 === y1 ? y0 : y0 + "–" + y1])
  }
  hintEl.textContent = coarse ? "Drag across the book to thumb through it" : "Move across the book to thumb through it"

  const washEls = [...app.querySelectorAll<HTMLElement>(".ps-wash i")]
  let washOn = 0
  function wash(color: string) {
    washOn = 1 - washOn
    washEls[washOn].style.setProperty("--w", color)
    washEls[washOn].classList.add("on")
    washEls[1 - washOn].classList.remove("on")
  }

  let labelTimer: ReturnType<typeof setTimeout> | undefined
  function labelText(book: Book) {
    const title = q(".ps-label-title")
    title.textContent = book.title
    facts(q(".ps-label-meta"), [book.year, `${book.page.w} × ${book.page.h} cm`, `${book.pageCount || book.spreads.length * 2} pages`])
    title.style.setProperty("--chars", String(Math.max(8, book.title.length))) // a long title is set smaller on a phone, not cut
    q(".ps-label-note").textContent = book.note || ""
    openBtn.setAttribute("aria-label", `Open ${book.title}`)
  }
  function label(book: Book, instant: boolean) {
    const fill = () => {
      labelText(book)
      placeLabel()
      labelIn.classList.remove("is-out")
    }
    clearTimeout(labelTimer)
    if (instant || REDUCED) return fill()
    labelIn.classList.add("is-out")
    labelTimer = after(fill, 110)
  }

  // the label sits under the book in hand, like the caption under a work
  function placeLabel() {
    const l = geo && geo.label
    if (!l) {
      labelIn.style.marginLeft = labelIn.style.width = labelIn.style.maxWidth = ""
      return
    }
    labelIn.style.marginLeft = l.left.toFixed(1) + "px"
    labelIn.style.width = l.width.toFixed(1) + "px"
    labelIn.style.maxWidth = "none"
  }

  /* ───────────────────────── layout ───────────────────────── */

  let sel = -1 // index of the book in hand
  // The form is the row of a wide box ("row"); the strip of an upright phone and the pile of an upright tablet are
  // item H3's, and the book being read (the demo's `reading`, which stills the shelf) is item H4's.
  let ajar = false
  let geo: { W: number; H: number; top: number; bottom: number; h: number; ground?: number; cm?: number; label?: { left: number; width: number } | null } | null = null
  const FACE = () => POSES.facing.ry
  const inHand = () => (sel < 0 ? null : items[sel])

  function facingWidth(it: Item, ry: number) {
    return it.W * Math.cos(rad(ry)) + it.T * Math.sin(rad(ry))
  }

  // the root's box, not the window's (and not the screen's: a kit page draws the site scaled down)
  function measure() {
    return { W: app.clientWidth, H: app.clientHeight, top: room.offsetTop, bottom: room.offsetTop + room.offsetHeight, h: room.offsetHeight }
  }
  // a pointer's place in the root's own pixels
  function local(e: { clientX: number; clientY: number }) {
    const a = app.getBoundingClientRect()
    const s = a.width / (app.clientWidth || 1) || 1
    return { x: (e.clientX - a.left) / s, y: (e.clientY - a.top) / s }
  }

  function layout({ immediate = false } = {}) {
    const m = (geo = measure())
    const selIt = items[sel] || null
    const maxHcm = Math.max(...books.map((b) => b.page.h))
    const Tcm = (it: Item) => it.spineCm
    const fy = FACE()
    // the book in hand is nearer, so it is drawn a little larger, but never taller than the tallest spine
    const kOf = (it: Item) => Math.min(HAND, maxHcm / it.book.page.h)
    const K = selIt ? kOf(selIt) : HAND
    const fcm = selIt ? (selIt.book.page.w * Math.cos(rad(fy)) + Tcm(selIt) * Math.sin(rad(fy)) + selIt.book.page.w * 0.3) * K : 0
    const othersCm = items.reduce((s, it, i) => s + (i === sel ? 0 : Tcm(it)), 0)
    // one scale for every book: as large as the room allows, whichever book is in hand
    const widest =
      Math.max(...items.map((it) => (it.book.page.w * Math.cos(rad(fy)) + it.book.page.w * 0.3 + Tcm(it)) * kOf(it) - Tcm(it))) +
      items.reduce((s, it) => s + Tcm(it), 0)
    // under a finger a spine needs some width to be hit: on touch screens thin spines are drawn a little thicker
    const minSpine = Math.min(...items.map(Tcm))
    let cm = 0,
      pad = 0
    for (let n = 0; n < 2; n++) {
      cm = clamp(Math.min((m.h - 82) / maxHcm, (m.W - 96 - items.length * pad) / widest), 5, 32)
      pad = coarse ? Math.max(0, Math.round(30 - minSpine * cm)) : 0
    }
    for (const it of items) if (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) it.setSize(cm, pad)
    app.style.setProperty("--b3d-year", clamp(cm * 0.56, 7.5, 11).toFixed(1) + "px")
    app.style.removeProperty("--b3d-spine-cap")
    const gapPx = 2
    const total = othersCm * cm + pad * (items.length - (selIt ? 1 : 0)) + fcm * cm + gapPx * (items.length - 1)
    const ground = m.bottom - 52
    // a long lens, centred on the row: standing books show a sliver of their side, not a slab
    const cam = { P: ROW_P, ox: m.W / 2, oy: ground - maxHcm * cm * 0.56 }
    setCamera(stage, cam)
    const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - cam.ox) / cam.P) * 180) / Math.PI)
    let x = (m.W - total) / 2
    // open in the hand: the cover lifts to the left. The books on that side step aside, and when the
    // row has no more room there the open book and everything right of it move over instead
    let stepAside = 0,
      pushed = 0
    if (selIt && ajar) {
      let left = x
      for (let i = 0; i < sel; i++) left += items[i].T + gapPx
      const leftBooks = left - x
      const EDGE = 28,
        gapL = leftBooks ? 30 : 0
      const free = Math.max(0, x - EDGE)
      const hinge0 = left + selIt.W * K * 0.15 + ((selIt.T * K) / 2) * Math.sin(rad(fy))
      // the lifted cover comes towards the eye and reads larger: where its free edge is seen
      const seen = (hinge: number, Wk: number, deg: number) => {
        const zx = Wk * Math.sin(rad(deg)) + 34
        return cam.ox + (hinge - Wk * Math.cos(rad(deg)) - cam.ox) * (cam.P / (cam.P - zx))
      }
      const least = EDGE + leftBooks + gapL // the cover's edge may come no further left than this
      let k = K,
        lean = OPEN.leanMin,
        shift = 0
      // a tall cover lifted towards the eye must not rise into the header
      const topSeen = () => cam.oy + (ground - selIt.H * k - cam.oy) * (cam.P / (cam.P - selIt.W * k * Math.sin(rad(OPEN.leanMin)) - 34))
      while (k > K * 0.8 && topSeen() < m.top + 14) k *= 0.985
      // as wide open as the room allows; if even the steepest lean does not fit, the book is held a little smaller
      const solve = () => {
        for (let deg = OPEN.leanMin; deg <= OPEN.leanMax; deg++) {
          let sh = 0
          for (let r = 0; r < 3; r++) sh = Math.max(0, sh + (least - seen(hinge0 + sh, selIt.W * k, deg)) / 1.08)
          lean = deg
          shift = sh
          if (sh <= free + 0.5) return true
        }
        return false
      }
      for (let n = 0; n < 9 && !solve(); n++) k *= 0.96
      shift = Math.min(shift, free)
      const hinge = hinge0 + shift,
        Wk = selIt.W * k
      const edge = seen(hinge, Wk, lean)
      stepAside = Math.max(0, left - (edge - gapL))
      // the right-hand page must not run into the books standing after it
      const shutEnd = left + (facingWidth(selIt, fy) + selIt.W * 0.3) * K + gapPx
      pushed = Math.max(0, Math.min(free, hinge + Wk * Math.cos(rad(OPEN.ry)) + 26 - shutEnd))
      selIt.open = { hinge, extent: hinge - edge, lean, cover: 180 + OPEN.ry - lean, k, Wk }
    }
    items.forEach((it, i) => {
      if (i === sel) {
        const padL = it.W * K * 0.15,
          wf = facingWidth(it, fy) * K
        const shut = { x, w: wf + it.W * K * 0.3 }
        if (ajar && it.open) {
          const o = it.open
          it.slot = { x: o.hinge - o.extent, w: o.extent + o.Wk * Math.cos(rad(OPEN.ry)) }
          if (!it.busy) it.to({ x: o.hinge, y: ground, sc: o.k, ry: OPEN.ry, cover: o.cover, fan: OPEN.fan }, { immediate })
        } else {
          it.slot = shut
          if (!it.busy) it.to({ x: x + padL + ((it.T * K) / 2) * Math.sin(rad(fy)), y: ground, sc: K }, { immediate })
        }
        x += shut.w + gapPx
      } else {
        const sx = i < sel ? x - stepAside : x + pushed
        it.slot = { x: sx, w: it.T }
        it.spineRy = spineRy(sx + it.T / 2)
        if (!it.busy) it.to({ x: sx + it.T / 2, y: ground, sc: 1, ...(it.pose === "spine" ? { ry: it.spineRy } : null) }, { immediate })
        x += it.T + gapPx
      }
      it.shadowK = 1
    })
    geo.ground = ground
    geo.cm = cm
    if (selIt) {
      // where the book stands when it is shut; the label does not move when it opens in the hand
      let bx = (m.W - total) / 2 + selIt.W * K * 0.15
      for (let i = 0; i < sel; i++) bx += items[i].T + gapPx
      const lpad = parseFloat(getComputedStyle(labelEl).paddingLeft) || 28
      const width = Math.min(m.W - 2 * lpad, Math.max(facingWidth(selIt, fy) * K, 620))
      geo.label = { left: clamp(bx, lpad, m.W - lpad - width) - lpad, width }
    }
    if (immediate) placeLabel()
  }

  function applyPoses({ immediate = false } = {}) {
    items.forEach((it, i) => {
      const pose = i === sel ? (ajar ? "ajar" : "facing") : "spine"
      it.setPose(pose, { immediate })
      if (pose === "spine") it.to({ ry: it.spineRy ?? 90 }, { immediate })
      if (i === sel && pose === "ajar" && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan }, { immediate })
      it.to({ z: i === sel ? 34 : 0 }, { immediate })
    })
  }

  /* ───────────────────────── choosing a book ───────────────────────── */

  function clearTimers(it: Item) {
    for (const t of it.timers || []) clearTimeout(t)
    it.timers = []
  }
  const later = (it: Item, ms: number, fn: () => void) => (it.timers ||= []).push(setTimeout(fn, REDUCED ? 0 : ms))

  function select(i: number, { instant = false } = {}) {
    i = clamp(i, 0, items.length - 1)
    if (i === sel) return
    const prev = items[sel],
      next = items[i]
    sel = i
    ajar = false
    hush(instant ? 300 : 900)
    clearTimeout(ajarTimer)
    clearTimeout(closeTimer)
    layout({ immediate: instant })
    if (instant) {
      applyPoses({ immediate: true })
    } else {
      if (prev) {
        // the book in hand goes back: turn, then slide in
        clearTimers(prev)
        prev.setPose("spine")
        later(prev, 700, () => prev.unmountLeaves())
        prev.to({ ry: prev.spineRy ?? 90 })
        prev.to({ z: prev.W * 0.34, tip: 0, out: 0 })
        later(prev, 230, () => prev.to({ z: 0 }))
      }
      // the chosen one comes out towards you, then turns to face you
      clearTimers(next)
      next.to({ z: next.W * 0.62, tip: 0, out: 0 })
      later(next, 110, () => next.setPose("facing"))
      later(next, 380, () => next.to({ z: 34 }))
    }
    next.mountLeaves()
    next.sharpen()
    warmFirst(next.book)
    wash(next.book.cover.wash || next.book.color)
    label(next.book, instant)
    syncHits()
  }

  // the first spreads of the book in hand are fetched at reading size before anyone asks for them
  const warmed = new Set<string>()
  function warmFirst(book: Book) {
    if (warmed.has(book.slug)) return
    warmed.add(book.slug)
    after(() => {
      if (books[sel] !== book) return warmed.delete(book.slug)
      for (const v of [1, 2]) for (const side of ["L", "R"] as const) void renderViewSide(book, v, side, { photosById, res: 1600 })
    }, 300)
  }

  /* ───────────────────────── hit areas, wave, thumb-through ───────────────────────── */

  const hitEls = items.map((_, i) => {
    const b = document.createElement("button")
    b.className = "ps-hit"
    b.type = "button"
    b.dataset.i = String(i)
    hits.append(b)
    return b
  })
  const handHitEl = () => hitEls[sel]
  const isHand = (b: Element | null) => !!b && b === handHitEl()
  function syncHits() {
    items.forEach((it, i) => {
      const b = hitEls[i]
      b.classList.toggle("is-facing", i === sel)
      b.removeAttribute("aria-current")
      b.setAttribute("aria-label", i === sel ? `Open ${it.book.title}` : `Pull out ${it.book.title}, ${it.book.year}`)
    })
  }
  const hitKey = new WeakMap<HTMLElement, string>()
  function putHit(b: HTMLElement, r: { left: number; top: number; width: number; height: number }) {
    const key = `${r.left | 0},${r.top | 0},${r.width | 0},${r.height | 0}`
    if (hitKey.get(b) === key) return
    hitKey.set(b, key)
    b.style.transform = `translate(${r.left.toFixed(1)}px,${r.top.toFixed(1)}px)`
    b.style.width = Math.max(10, r.width).toFixed(1) + "px"
    b.style.height = Math.max(10, r.height).toFixed(1) + "px"
  }
  function placeHits() {
    if (dead) return
    items.forEach((it, i) => {
      let r = it.rect()
      if (it.slot && i !== sel) r = { ...r, left: it.slot.x, width: it.slot.w }
      putHit(hitEls[i], r)
    })
  }
  const offFrame = onFrame(placeHits)
  off.push(() => void offFrame())

  // the wave: every book near the pointer tips out a little, as if a finger ran along the spines
  function wave(px: number, py: number) {
    const { x: X, y: Y } = local({ clientX: px, clientY: py })
    items.forEach((it, i) => {
      if (i === sel || it.busy || !it.slot) return
      let d = X - (it.slot.x + it.slot.w / 2)
      const sigma = Math.max(34, it.T * 1.25)
      const r = it.rect()
      if (Y < r.top - 60 || Y > r.bottom + 40) d = 1e6
      const k = Math.exp(-(d * d) / (sigma * sigma))
      it.to({ tip: 7.5 * k, out: 22 * k })
    })
  }
  function calm() {
    items.forEach((it, i) => i !== sel && !it.busy && it.to({ tip: 0, out: 0 }))
  }

  let ajarTimer: ReturnType<typeof setTimeout> | undefined, closeTimer: ReturnType<typeof setTimeout> | undefined, idleTimer: ReturnType<typeof setTimeout> | undefined
  function setAjar(on: boolean) {
    if (ajar === on || sel < 0) return
    ajar = on
    if (on) hintEl.classList.add("is-done")
    const it = inHand()
    if (!it) return
    it.mountLeaves()
    layout()
    it.setPose(on ? "ajar" : "facing")
    if (on && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan })
  }
  function thumb(px: number) {
    const it = inHand()
    if (!it || !ajar || !it.slot || !it.sample) return
    const x = local({ clientX: px, clientY: 0 }).x
    const p = clamp((x - it.slot.x - it.slot.w * 0.14) / (it.slot.w * 0.72), 0, 1)
    // the hand only ever finds photographs: the left edge is the first spread, the right edge the last one;
    // the title page, the colophon and the endpapers are not in reach
    const lastSpread = it.views.length - 2
    const sample = it.sample
    let lo = sample.findIndex((v) => v >= 1),
      hi = sample.length - 1
    while (hi > lo && sample[hi] > lastSpread) hi--
    if (lo < 0) lo = hi = 0
    const at = (lo + p * (hi - lo)) / it.N
    it.riffle(at, { loose: true })
    clearTimeout(idleTimer)
    idleTimer = after(() => ajar && it.riffle(clamp(Math.round(it.rp * it.N), lo, hi) / it.N), 240)
  }

  let drag: { x: number; y: number; lx: number; ly: number; t: number; scrub: boolean; id: number } | null = null
  let press: { id: number; x: number; y: number; far: boolean } | null = null
  // After a book is chosen or closed the pointer is usually still on it. The cover holds: while the book is
  // still turning nothing opens it, and after that only a pointer that has left the book and come back, or
  // has moved a clear way across it. (A book that moves under a resting pointer raises the same events as a
  // pointer that moves over a resting book, so they are told apart by where the pointer really is.)
  let quiet: { x: number | null; y: number | null; until: number } | null = null
  const last: { x: number | null; y: number | null } = { x: null, y: null }
  const hush = (ms = 900) => (quiet = { x: last.x, y: last.y, until: performance.now() + (REDUCED ? 200 : ms) })
  const hushed = (e: PointerEvent) => {
    if (!quiet) return false
    if (performance.now() < quiet.until || quiet.x == null || quiet.y == null) {
      quiet.x = e.clientX
      quiet.y = e.clientY
      return true
    }
    if (Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) < 48) return true
    quiet = null
    return false
  }
  listen(
    app,
    "pointermove",
    (e) => {
      last.x = e.clientX
      last.y = e.clientY
      if (!quiet) return
      if (performance.now() < quiet.until || quiet.x == null || quiet.y == null) {
        quiet.x = e.clientX
        quiet.y = e.clientY
      } else if (e.target !== handHitEl() && Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) > 6) quiet = null // it has left the book
    },
    { passive: true, capture: true },
  )
  const wantAjar = (x: number) => {
    clearTimeout(closeTimer)
    clearTimeout(ajarTimer)
    ajarTimer = after(() => {
      setAjar(true)
      thumb(last.x ?? x)
    }, 120)
  }
  const hitOf = (e: Event) => (e.target as Element | null)?.closest?.(".ps-hit") as HTMLButtonElement | null
  listen(hits, "pointerover", (e) => {
    const b = hitOf(e)
    if (!b || e.pointerType === "touch") return
    if (isHand(b) && !hushed(e)) wantAjar(e.clientX)
  })
  listen(hits, "pointerout", (e) => {
    const b = hitOf(e)
    if (!b || e.pointerType === "touch") return
    if (isHand(b)) {
      clearTimeout(ajarTimer)
      clearTimeout(closeTimer)
      closeTimer = after(() => setAjar(false), 180)
    }
  })
  listen(hits, "pointermove", (e) => {
    if (drag) {
      drag.lx = e.clientX
      drag.ly = e.clientY
      if (Math.abs(e.clientX - drag.x) > 8 && !drag.scrub) {
        drag.scrub = true
        setAjar(true)
      }
      if (drag.scrub) thumb(e.clientX)
      return
    }
    if (press && e.pointerId === press.id) {
      // a finger run along the books: they tip out under it, one after another
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.far = true
      wave(e.clientX, e.clientY)
      return
    }
    if (e.pointerType === "touch") return
    const b = hitOf(e)
    if (isHand(b)) {
      calm()
      if (ajar) thumb(e.clientX)
      else if (quiet && !hushed(e)) wantAjar(e.clientX)
    } else wave(e.clientX, e.clientY)
  })
  listen(hits, "pointerleave", calm)
  listen(hits, "pointerdown", (e) => {
    const b = hitOf(e)
    if (!b) return
    const hand = isHand(b)
    if (hand && e.pointerType !== "mouse") {
      drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), scrub: false, id: e.pointerId }
      try {
        b.setPointerCapture(e.pointerId)
      } catch {
        /* the pointer is gone already */
      }
    } else if (!hand && e.pointerType !== "mouse") {
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }
      wave(e.clientX, e.clientY)
    }
  })
  let suppressClick = 0
  const endDrag = () => {
    if (press) {
      if (press.far) suppressClick = performance.now()
      press = null
      after(calm, 140)
    }
    if (!drag) return
    const was = drag
    drag = null
    if (was.scrub) {
      suppressClick = performance.now()
      clearTimeout(closeTimer)
      closeTimer = after(() => setAjar(false), 2600)
    }
  }
  listen(hits, "pointerup", endDrag)
  listen(hits, "pointercancel", endDrag)
  listen(hits, "click", (e) => {
    const b = hitOf(e)
    if (!b) return
    if (performance.now() - suppressClick < 250) return
    calm()
    if (isHand(b)) openBook(ajar ? (inHand()?.thumbView ?? 0) : 0)
    else select(+(b.dataset.i ?? 0))
  })
  listen(openBtn, "click", () => openBook(ajar && inHand() ? (inHand()?.thumbView ?? 0) : 0))

  // A ring is drawn round a book only while the keyboard is being used to move between them; taking the mouse
  // or a finger to the page clears it. Keys are heard on the root (spec rd-shelf 2), not on the document.
  const KEYS_MOVE = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
  listen(app, "keydown", (e) => KEYS_MOVE.has(e.key) && app.classList.add("is-kbd"), { capture: true })
  listen(app, "pointerdown", () => app.classList.remove("is-kbd"), { capture: true })
  listen(app, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (!sheet.hidden) {
      if (e.key === "Escape") closeCredits()
      return
    }
    const on = document.activeElement
    const onHit = !!on && on.classList.contains("ps-hit")
    const follow = () => onHit && hitEls[sel].focus({ preventScroll: true })
    if (e.key === "ArrowRight") {
      select(sel + 1)
      follow()
      e.preventDefault()
    } else if (e.key === "ArrowLeft") {
      select(sel - 1)
      follow()
      e.preventDefault()
    } else if (e.key === "Enter" && (on === app || onHit)) {
      const f = onHit ? +((on as HTMLElement).dataset.i ?? sel) : sel
      e.preventDefault()
      if (f === sel) openBook(0)
      else select(f)
    }
  })

  /* ───────────────────────── opening (the reader is item H4's) ───────────────────────── */

  function openBook(view = 0) {
    const it = inHand()
    if (!it) return
    opts.onOpen?.(it.book, view)
  }

  /* ───────────────────────── credits ───────────────────────── */

  {
    const LICENCE_URL: Record<string, string> = {
      "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
      "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
      "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
      "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
    }
    const el = (tag: string, cls: string | null, text?: string) => {
      const e = document.createElement(tag)
      if (cls) e.className = cls
      if (text != null) e.textContent = text
      return e
    }
    const link = (text: string, href?: string) => {
      if (!href) return document.createTextNode(text)
      const a = el("a", null, text) as HTMLAnchorElement
      a.href = href
      a.target = "_blank"
      a.rel = "noopener noreferrer"
      return a
    }
    const licences = (str: string) => {
      const f = document.createDocumentFragment()
      String(str)
        .split(/\s*\/\s*/)
        .forEach((l, i) => {
          if (i) f.append(" and ")
          f.append(link(l, LICENCE_URL[l]))
        })
      return f
    }
    const list = q(".ps-sheet-list")
    for (const b of books) {
      const s = opts.seriesBySlug[b.slug]
      const li = el("li", null)
      li.append(el("b", null, b.title))
      const c = s?.photographer
      const who = el("span", "ps-cr-who")
      if (!c) who.textContent = "Credit not in the manifest yet"
      else if (typeof c === "string") who.textContent = c
      else who.append("Photographs by ", link(c.name, c.profileUrl))
      li.append(who)
      if (s?.licence) {
        const lic = el("span", "ps-cr-lic")
        lic.append(licences(s.licence))
        li.append(lic)
      }
      // a licence that asks for attribution gets every photograph named with its own page
      if (s && !/^CC0/.test(s.licence || "CC0") && s.photos?.some((ph) => ph.pageUrl)) {
        const d = el("details", "ps-cr-each")
        d.append(el("summary", null, `${s.photos.length} photographs, each with its source`))
        const ol = el("ol", null)
        for (const ph of s.photos) {
          const item = el("li", null)
          item.append(link(ph.author || (typeof c === "object" ? c.name : "") || "Photograph", ph.pageUrl), ", ", licences(ph.licence || s.licence || ""))
          ol.append(item)
        }
        d.append(ol)
        li.append(d)
      }
      list.append(li)
    }
  }
  function openCredits() {
    sheet.hidden = false
    creditsX.focus({ preventScroll: true })
  }
  function closeCredits() {
    sheet.hidden = true
    creditsBtn.focus({ preventScroll: true })
  }
  listen(creditsBtn, "click", openCredits)
  listen(creditsX, "click", closeCredits)
  listen(sheet, "click", (e) => {
    if (e.target === sheet) sheet.hidden = true
  })

  /* ───────────────────────── arrival ───────────────────────── */

  const decoded = (el: Element, ms: number) => {
    const one = (im: HTMLImageElement) =>
      (im.complete
        ? Promise.resolve()
        : new Promise<void>((r) => {
            im.addEventListener("load", () => r(), { once: true })
            im.addEventListener("error", () => r(), { once: true })
          })
      ).then(() => (im.decode ? im.decode().catch(() => {}) : null))
    return Promise.race([Promise.all([...el.querySelectorAll("img")].map(one)), new Promise((r) => setTimeout(r, ms))])
  }

  // Nothing is shown until the shelf is whole: fonts in, the covers that will be seen decoded. The first
  // frame already has every book standing and the label under the one in hand; the arrival is only the
  // books settling onto the surface.
  async function start() {
    if (dead || !items.length) return
    const want = opts.start?.link ?? ""
    let first = books.findIndex((b) => linkOf(b) === want)
    if (first < 0) first = books.findIndex((b) => b.slug === want)
    if (first < 0) first = 0 // (a link to a book not on the shelf, and its message, are item H5's)

    syncHits()
    labelText(books[first]) // gives the label its height before the room is measured
    select(first, { instant: true })
    const seenFirst = [items[first].frontOut, ...items.filter((_, i) => i !== first).map((it) => it.el.querySelector(".ps-b3d-spine"))].filter(
      (el): el is HTMLElement => !!el,
    )
    await Promise.race([Promise.all(seenFirst.map((el) => decoded(el, 1400))), new Promise((r) => setTimeout(r, 1400))])
    if (dead) return
    layout({ immediate: true })
    applyPoses({ immediate: true })
    placeHits()
    hush(700)
    if (opts.hold === "loading") {
      app.classList.add("is-held") // the shelf is never whole: the paper only
      return
    }
    if (!REDUCED) {
      items.forEach((it, i) => {
        it.to({ lift: 10 + ((i * 7) % 4) * 5 }, { immediate: true })
        after(() => it.to({ lift: 0 }), 90 + i * 38)
      })
    }
    app.classList.add("is-ready")
    const s = opts.start
    if (s?.focus != null && hitEls[s.focus]) {
      app.classList.add("is-kbd")
      hitEls[s.focus].focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    } else if (host.closest(".pk-full")) app.focus({ preventScroll: true }) // full view: the keys are the shelf's
    if (s?.credits) openCredits()
  }

  let rs = 0
  const relayout = () => {
    cancelAnimationFrame(rs)
    rs = requestAnimationFrame(() => {
      if (dead || sel < 0) return
      layout({ immediate: true })
      applyPoses({ immediate: true })
      placeHits()
    })
  }
  off.push(root.onResize(relayout))
  // the room also changes when the label or the fonts change height
  let roomH = 0
  const ro = new ResizeObserver(() => {
    const h = room.clientHeight
    if (roomH && Math.abs(h - roomH) > 1 && sel >= 0) layout()
    roomH = h
  })
  ro.observe(room)

  void (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(() => void start()))

  return {
    get sel() {
      return sel
    },
    select: (i, o) => select(i, o),
    destroy() {
      dead = true
      cancelAnimationFrame(rs)
      ro.disconnect()
      for (const fn of off) fn()
      for (const t of timers) clearTimeout(t)
      for (const it of items) {
        clearTimers(it)
        it.destroy()
      }
      app.remove()
      root.destroy()
    },
  }
}
