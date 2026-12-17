// The shelf: a row of books you can run your hand along, pull out and thumb through. Port of the Studio's
// shelf/app.js (the markup of shelf/index.html), every number unchanged, in its three forms: the row of a wide box,
// where the book in hand stands in the row and every book is made smaller until all fit (spec rd-shelf 4.2, "while
// byW ≥ 0.75 × byH the demo's layout is untouched"); the strip of an upright phone, where the row is a strip of
// spines under the thumb and the chosen book faces you above it; the pile of an upright tablet, where the book in
// hand stands on the others lying flat. The box rule (spec rd-shelf 2): the shelf is drawn in its root, never in the
// window; it reads the root's box (the form too), hears keys on the root and writes no address.
// A row too long for the box (H6, spec rd-shelf 4.2) runs out of it at the size the room's height gives; its sums are
// row.ts's, and only the books in sight are made. The map of a long row (H7, spec rd-shelf 4.3, map.ts) stands under
// the count; on a phone whose strip runs sideways it lies in a band under the strip. An upright tablet keeps the pile
// up to eight books and takes the phone's strip from nine (spec rd-shelf 4.2). The reader is `onOpen`'s (H4).
// One book, no books and a lost link (H5, spec rd-shelf 4.1, 4.6): one book on an upright phone stands alone in the
// pile's form, nothing under it (`.is-one`); a shelf with no books is its header, its footer and one line; a link to a
// book not on the shelf brings the newest to hand and says so.
import "./engine.css"
import "./book3d.css"
import "./shelf.css"
import "./noscript.css"
import { Book3D, onFrame, POSES, renderViewSide, setCamera } from "./book3d"
import { displaySpineCm, spineWidthCm, type Book, type PhotosById } from "./engine"
import { labelFacts, NO_BOOKS, noScriptMarkup, pageMarkup, type ShelfOwner } from "./page"
import { siteRoot, type SiteRoot } from "./root"
import { makeMap, PHONE_MAP, WIDE_MAP, type ShelfMap } from "./map"
import { arriveAt, clampStart, GAP, GONE_MS, isLong, placesOf, seenRange, SEEN, startFor, stopsOf, wheelPx, type RowPlaces } from "./row"

export type { ShelfOwner } from "./page"
/** A shelf with no books (spec rd-shelf 4.6): the line where the no-script line stands (`page.ts` holds it). */
export { NO_BOOKS } from "./page"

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
  /** A long row: where the place of the book in hand begins, in px from the box's left (SH08: 372). */
  place?: number
  /** A long row: the book (its title) the pointer rests on in the map, named (SH08: `Patagonia`). */
  over?: string
  /** The shelf's message (a lost link's) stands until the next one, held for the still. */
  held?: boolean
}

/** A link to a book that is not on the shelf (spec rd-shelf 4.6): the newest is in hand, and the shelf says this. */
export const LOST_LINK = "That book is not on this shelf any more"

export interface ShelfOptions {
  books: Book[]
  owner: ShelfOwner
  photosById: PhotosById
  seriesBySlug: Record<string, ShelfSeries | undefined>
  creditOf: (book: Book) => string
  start?: ShelfStart
  /** `false`: the footer has no `Photo credits` (nor does `start.credits` open the sheet), whatever `seriesBySlug`
   *  holds. */
  credits?: boolean
  /** `loading`: the shelf is not whole yet, so nothing but the paper is shown (spec rd-shelf SH20). `noscript` (the
   *  kit only): the page a browser without scripts reads, `noScriptMarkup` in a root that scrolls, the scene not
   *  started (SH19, rd-prod-w8-1 §2.5). */
  hold?: "loading" | "noscript"
  /** Where "Make your own" leads; `null`: it is not drawn and `Made with Polka` stands alone (`page.ts`). */
  makeHref?: string | null
  /** The book is opened at a view (the reader is item H4's; until then the shelf only says it was asked). */
  onOpen?: (book: Book, view: number) => void
  /** The site's message (the reader's toast, `reading.ts`): the shelf says a lost link through it. */
  say?: (text: string, o?: { held?: boolean }) => void
}

export interface Shelf {
  readonly sel: number
  select: (i: number, o?: { instant?: boolean }) => void
  destroy: () => void
}

// a place in the row or the strip (x, w); in the pile a lying book's place is up and down (y, h)
type Slot = { x: number; w: number; y?: number; h?: number }
type Item = Book3D & {
  slot?: Slot
  spineRy?: number
  busy?: boolean
  timers?: ReturnType<typeof setTimeout>[]
  open?: { hinge: number; extent: number; lean: number; cover: number; k: number; Wk: number }
}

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

/** The page a browser without scripts reads (rd-prod-w8-1 §2.5, the kit's `No script` scenarios): no `.ps-app` of
 *  the shelf's own; the root becomes a document (`is-doc`) whose window is the box's height (`--ps-doc-h`, again on
 *  resize) and holds `noScriptMarkup`: with `start.link` naming a book of `books`, that book's address, else the
 *  shelf's. The kit writes no address, so every `href` of the block is `#` and a press on it does nothing; `Make
 *  your own` keeps its link. No scene, no `is-ready`. */
function noScriptPage(host: HTMLElement, root: SiteRoot, opts: ShelfOptions): Shelf {
  const want = opts.start?.link
  const book = want ? opts.books.find((b) => linkOf(b) === want || b.slug === want) : undefined
  const markup = noScriptMarkup(opts.owner, {
    makeHref: opts.makeHref ?? null,
    ...(book
      ? { book: { ...book, shelfHref: "#" } }
      : { books: opts.books.map((b) => ({ title: b.title, year: b.year, color: b.color, page: b.page, href: "#" })) }),
  })
  host.classList.add("is-doc")
  const docH = () => host.style.setProperty("--ps-doc-h", `${String(root.box.h)}px`)
  docH()
  const offResize = root.onResize(docH)
  host.insertAdjacentHTML("beforeend", markup)
  const app = host.lastElementChild as HTMLElement
  const still = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('.ps-ns a[href="#"]')) e.preventDefault()
  }
  app.addEventListener("click", still)
  return {
    sel: -1,
    select: () => {},
    destroy() {
      offResize()
      app.removeEventListener("click", still)
      app.remove()
      host.classList.remove("is-doc")
      host.style.removeProperty("--ps-doc-h")
      root.destroy()
    },
  }
}

/** A shelf with no books (spec rd-shelf 4.6): the header without a count (the line says it), the footer, and
 *  `No books on this shelf yet.` where the no-script line stands; no row, label or map. With no photographs on the
 *  shelf there is nothing to credit, so the footer has no `Photo credits`. Shown once the fonts are in, as a shelf
 *  is shown whole (`loading` holds it at the paper). */
function emptyShelf(app: HTMLElement, root: SiteRoot, opts: ShelfOptions): Shelf {
  const q = (sel: string) => app.querySelector<HTMLElement>(sel) as HTMLElement
  app.classList.add("is-empty")
  for (const sel of [".ps-count", ".ps-label"]) q(sel).hidden = true
  // a page written with `credits: false` has no button to hide
  const creditsBtn = app.querySelector<HTMLElement>(".ps-credits-btn")
  if (creditsBtn) creditsBtn.hidden = true
  app.append(Object.assign(document.createElement("p"), { className: "ps-empty", textContent: NO_BOOKS }))
  let dead = false
  void (document.fonts?.ready || Promise.resolve()).then(() =>
    requestAnimationFrame(() => {
      if (dead) return
      app.classList.add(opts.hold === "loading" ? "is-held" : "is-ready")
    }),
  )
  return {
    sel: -1,
    select: () => {},
    destroy() {
      dead = true
      app.remove()
      root.destroy()
    },
  }
}

const HAND = 1.12 // scale of the book in hand, in the row
const ROW_P = 5600 // camera distance for the row
// open in the hand: the block turns a little towards you, the cover leans out between these two angles
const OPEN = { ry: 10, leanMin: 56, leanMax: 74, fan: -0.3 } // the turned leaves close up towards their free edge

/** Build the shelf into `host` (which becomes the site's root `.pk-site`). */
export function mountShelf(host: HTMLElement, opts: ShelfOptions): Shelf {
  const { books, owner, photosById, creditOf } = opts
  const root = siteRoot(host)
  if (opts.hold === "noscript") return noScriptPage(host, root, opts)
  // the demo's `.app`: it fills the root, takes the keys and holds everything the shelf draws
  // `credits: false` (a real site): no `Photo credits` and no sheet in the page at all
  host.insertAdjacentHTML("beforeend", pageMarkup(owner, { makeHref: opts.makeHref, credits: opts.credits !== false }))
  const app = host.lastElementChild as HTMLElement
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector<T>(sel) as T
  if (!books.length) return emptyShelf(app, root, opts)
  const room = q(".ps-room"),
    stage = q(".ps-b3d-stage:not(.ps-hand):not(.ps-hand-out)"),
    handStage = q(".ps-hand"),
    outStage = q(".ps-hand-out"),
    rack = q(".ps-rack"),
    rackHint = q(".ps-rack-hint"),
    top = q(".ps-top"),
    who = q(".ps-who"),
    countEl = q(".ps-count"),
    foot = q(".ps-foot"),
    hits = q(".ps-hits"),
    shadows = q(".ps-b3d-shadows"),
    labelEl = q(".ps-label"),
    labelIn = q(".ps-label-in"),
    hintEl = q(".ps-hint"),
    openBtn = q<HTMLButtonElement>(".ps-open"),
    // the credits sheet and its two buttons: absent on a page written with `credits: false`
    sheet = app.querySelector<HTMLElement>(".ps-sheet"),
    creditsBtn = app.querySelector<HTMLButtonElement>(".ps-credits-btn"),
    creditsX = app.querySelector<HTMLButtonElement>(".ps-credits-x")
  const sheetOpen = () => !!sheet && !sheet.hidden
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

  // A book's object is made when it is wanted: every one in a row that fits, in the strip and in the pile; in a long
  // row only those in sight (spec rd-shelf 2, `_shelf-row.js` `seen`), each removed `GONE_MS` after it has left.
  const items: (Item | undefined)[] = books.map(() => undefined)
  // spines are drawn thicker than the printed book would be, so a title can be read on them; thickness still follows
  // page count (Book3D's own sum, known before the object is made)
  const spineCm = books.map((b) => Math.max(displaySpineCm(b), spineWidthCm({ ...b, pageCount: b.pageCount || b.spreads.length * 2 })))
  const size = { cm: 0, pad: 0 }
  const fresh = new Set<number>() // made since the last layout: they start where the row stood before it
  const goneTimers = new Map<number, ReturnType<typeof setTimeout>>()
  function bookAt(i: number): Item {
    const had = items[i]
    if (had) return had
    const book = books[i]
    if (!book) throw new RangeError(`no book at ${i}`)
    const it: Item = new Book3D({ book, photosById, author: owner.name, credit: creditOf(book), shadowLayer: shadows, minSpineCm: displaySpineCm(book), pagesToShow: 12 })
    if (size.cm) it.setSize(size.cm, size.pad)
    stage.append(it.el)
    items[i] = it
    fresh.add(i)
    const hit = hitEls[i]
    if (hit) hit.hidden = false
    return it
  }
  function unmake(i: number) {
    const it = items[i]
    clearTimeout(goneTimers.get(i))
    goneTimers.delete(i)
    if (!it || i === sel) return
    clearTimers(it)
    it.destroy()
    items[i] = undefined
    fresh.delete(i)
    const hit = hitEls[i]
    if (hit) hit.hidden = true
  }
  const makeAll = () => books.map((_, i) => bookAt(i))
  const each = (fn: (it: Item, i: number) => void) => items.forEach((it, i) => it && fn(it, i))

  // strip: the book that faces you is an object of its own (its spine stays in the row), made when first wanted
  const hands = new Map<number, Item>()
  type Tuned = "x" | "y" | "z" | "ry" | "sc"
  const HAND_FAST: Record<Tuned, [number, number]> = { x: [760, 50], y: [760, 50], z: [720, 48], ry: [680, 47], sc: [720, 48] } // a swap is done in under 200 ms
  const tune0 = new Map<Item, Record<Tuned, [number, number]>>()
  function handOf(i: number) {
    let h = hands.get(i)
    if (!h) {
      const book = books[i]
      if (!book) throw new RangeError(`no book at ${i}`)
      const made: Item = new Book3D({ book, photosById, author: owner.name, credit: creditOf(book), shadowLayer: shadows, minSpineCm: displaySpineCm(book), pagesToShow: 12 })
      tune0.set(made, Object.fromEntries((Object.keys(HAND_FAST) as Tuned[]).map((k) => [k, [made.p[k].k, made.p[k].c]])) as Record<Tuned, [number, number]>)
      made.setShadow(0)
      hands.set(i, made)
      h = made
    }
    return h
  }
  // quick for a swap under the thumb, at a book's own pace for everything else (opening, the way to the reader)
  function fast(h: Item, on: boolean) {
    const t0 = tune0.get(h)
    if (!t0) return
    for (const k of Object.keys(HAND_FAST) as Tuned[]) [h.p[k].k, h.p[k].c] = on ? HAND_FAST[k] : t0[k]
  }

  /* ───────────────────────── page furniture ───────────────────────── */

  {
    const years = books.map((b) => +b.year).filter(Boolean)
    const y0 = Math.min(...years),
      y1 = Math.max(...years)
    facts(q(".ps-count"), [`${books.length} ${books.length === 1 ? "book" : "books"}`, y0 === y1 ? y0 : y0 + "–" + y1])
  }
  hintEl.textContent = coarse ? "Drag across the book to thumb through it" : "Move across the book to thumb through it"

  // the map of a long row (spec rd-shelf 4.3): under the count while the row is long (`.is-long`); on a phone, in a
  // band under the strip while the strip runs sideways (`.is-mapped`). Each is made the first time it is wanted.
  let wideMap: ShelfMap | null = null,
    phoneMap: ShelfMap | null = null
  const band = document.createElement("div")
  band.className = "ps-map-band"
  function wide(): ShelfMap {
    if (wideMap) return wideMap
    const map = (wideMap = makeMap(books, WIDE_MAP))
    q(".ps-top-r").append(map.el)
    hearMap(map)
    hearWide(map)
    return map
  }
  function phone(): ShelfMap {
    if (phoneMap) return phoneMap
    const map = (phoneMap = makeMap(books, PHONE_MAP))
    band.style.width = map.width + 16 + "px"
    band.append(map.el)
    rack.append(band)
    hearMap(map)
    hearBand(map)
    return map
  }

  const washEls = [...app.querySelectorAll<HTMLElement>(".ps-wash i")]
  let washOn = 0
  function wash(color: string) {
    washOn = 1 - washOn
    washEls[washOn]?.style.setProperty("--w", color)
    washEls[washOn]?.classList.add("on")
    washEls[1 - washOn]?.classList.remove("on")
  }

  let labelTimer: ReturnType<typeof setTimeout> | undefined
  function labelText(book: Book) {
    const title = q(".ps-label-title")
    title.textContent = book.title
    facts(q(".ps-label-meta"), labelFacts(book))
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
  // "row" in a wide box, "strip" in an upright phone's, "pile" in an upright tablet's. (The book being read, the
  // demo's `reading`, which stills the shelf, is item H4's.)
  let mode: "row" | "strip" | "pile" = "row"
  let ajar = false
  type Rack = { top: number; bottom: number; h: number }
  type Geo = {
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
  let geo: Geo | null = null
  const FACE = () => (mode === "row" ? POSES.facing.ry : mode === "strip" ? 13 : 16)
  const RAISE = 18 // strip: how far the chosen spine stands above the others
  const RACK_TOP = RAISE + 8 // room above the tallest spine for it to rise into
  // the object that is the book in hand: in the strip it is not the one standing in the row
  const inHand = () => (sel < 0 ? null : mode === "strip" ? handOf(sel) : items[sel])
  // strip: the row scrolls (in whole spines) when the books do not fit across the box
  const strip = { scroll: 0, max: 0, slot: 44, side: 4, t: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined, hintH: 34 }
  // The demo keeps the hint's "seen" for the browser's session; the kit writes nothing (spec rd-shelf 2), so the
  // hint is seen once per shelf, and every scenario opens as a first visit does.
  let hintSeen = false
  function hintDone() {
    if (hintSeen) return
    hintSeen = true
    rackHint.classList.add("is-done")
  }
  // on a phone the open book is held as a steeper V, so both pages stay on the screen
  const PILE_OPEN = { ry: -36, cover: 108, fan: 0.8 }

  function facingWidth(it: Item, ry: number) {
    return it.W * Math.cos(rad(ry)) + it.T * Math.sin(rad(ry))
  }

  // the root's box, not the window's (and not the screen's: a kit page draws the site scaled down)
  // (in fractions of a pixel, as the demo's getBoundingClientRect reads them: a room 247.73 tall is not 248, and a
  // book's width is rounded from its size in cm, so the half pixel can be a whole one)
  function measure() {
    const a = app.getBoundingClientRect()
    const s = a.width / (app.clientWidth || 1) || 1
    const within = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return { top: (r.top - a.top) / s, bottom: (r.bottom - a.top) / s, h: r.height / s }
    }
    const r = within(room)
    // the room as it would be without the map's slot in the header (the 75 % rule reads that one, spec rd-shelf 4.2)
    const head = within(top),
      bare = r.h + head.bottom - Math.max(within(who).bottom, within(countEl).bottom)
    return { W: app.clientWidth, H: app.clientHeight, top: r.top, bottom: r.bottom, h: r.h, bare, rack: within(rack) }
  }

  // A row needs a wide room. An upright phone has the book in hand above a strip of spines for the thumb; a
  // tablet held upright has the book in hand on a pile of the others. (The demo's `?phone=pile` is not a state a
  // scenario gives.) The box decides, not the window.
  function decideMode() {
    const W = app.clientWidth,
      H = app.clientHeight
    const was = mode
    // (an upright tablet: the pile holds up to eight books; from nine it is the phone's strip, spec rd-shelf 4.2)
    // (one book on a phone: no row of spines to run a thumb along, so the pile's form with nothing under the book,
    // the Studio's `?phone=pile`; the book and its label stand together, 100 px above the footer, spec rd-shelf 4.1)
    const one = books.length === 1
    mode = W < 720 ? (one ? "pile" : "strip") : W < 1000 && H > W * 1.15 ? (books.length <= 8 ? "pile" : "strip") : "row"
    app.classList.toggle("is-one", one && W < 720)
    if (mode === was) return
    app.classList.toggle("is-strip", mode === "strip")
    // (the demo hides it; here it is on the page only in the strip, so the row's and the pile's buttons are the books')
    if (mode === "strip") hits.prepend(handHit)
    else handHit.remove()
    if (was === "strip") {
      clearTimeout(outTimer)
      clearTimeout(strip.timer)
      outgoing = null
      for (const h of hands.values()) dropHand(h)
      each((it) => {
        it.cam = null
        it.to({ lift: 0, out: 0, tip: 0 }, { immediate: true })
      })
    }
    if (sel >= 0) syncHits()
  }
  // strip: the row takes a share of what the header, the label and the footer leave; the book in hand has the rest
  function sizeRack() {
    const used = top.offsetHeight + labelEl.offsetHeight + foot.offsetHeight
    const rest = app.clientHeight - used
    const spineH = clamp(Math.round((rest - strip.hintH - RACK_TOP) * 0.36), 90, 236)
    app.style.setProperty("--rack-h", spineH + RACK_TOP + strip.hintH + "px")
  }
  // a pointer's place in the root's own pixels
  function local(e: { clientX: number; clientY: number }) {
    const a = app.getBoundingClientRect()
    const s = a.width / (app.clientWidth || 1) || 1
    return { x: (e.clientX - a.left) / s, y: (e.clientY - a.top) / s }
  }

  // A long row is not fitted: it starts where the last layout left it (`rowX`), or where `pin` asks.
  let rowX: number | null = null
  // (a book brought to hand keeps its place's left edge; the wheel asks for a start; Home and End for an end)
  let pin: { i: number; left: number } | { x: number } | "start" | "end" | null = null
  function setLong(on: boolean) {
    if (app.classList.contains("is-long") === on) return false
    app.classList.toggle("is-long", on) // (the header takes the map's slot, so the room changes)
    if (!on) {
      rowX = null
      for (const t of goneTimers.values()) clearTimeout(t)
      goneTimers.clear()
    }
    return true
  }
  // whether a book's place reaches within `SEEN` of the box now (a long row's place, a strip's slot); else every book is
  function inSight(i: number) {
    const g = geo
    if (!g) return true
    if (mode === "strip" && g.strip) {
      const l = g.strip.x0 + i * g.strip.slot
      return l + g.strip.slot > -SEEN && l < g.W + SEEN
    }
    if (mode !== "row" || !g.row) return true
    const [a, b] = seenRange(g.row, g.W, g.row.x)
    return i >= a && i <= b
  }
  // a long row or a strip: a book that has left the box goes some time after, once it is out of sight where it is drawn
  function gone(i: number) {
    if (goneTimers.has(i)) return
    goneTimers.set(
      i,
      after(() => {
        goneTimers.delete(i)
        const it = items[i]
        if (!it || i === sel || inSight(i)) return
        const x = it.p.x.x
        if (x + it.T > -SEEN && x - it.T < (geo?.W ?? 0) + SEEN) gone(i)
        else unmake(i)
      }, GONE_MS),
    )
  }

  function layout({ immediate = false } = {}) {
    decideMode()
    if (mode !== "row") setLong(false)
    if (mode === "pile") fresh.clear() // (the pile places every book itself; the strip reads `fresh`)
    // a strip that runs sideways has the map in a band under it (the band takes its height from the room)
    const mapped = mode === "strip" && stripRuns()
    if (mapped) phone()
    app.classList.toggle("is-mapped", mapped)
    if (mode === "strip") sizeRack()
    let m = (geo = measure())
    if (mode === "strip") return layoutStrip(m, immediate)
    if (mode === "pile") return layoutPile(m, immediate)
    const nBooks = books.length
    const maxHcm = Math.max(...books.map((b) => b.page.h))
    const fy = FACE()
    // the book in hand is nearer, so it is drawn a little larger, but never taller than the tallest spine
    const kOf = (b: Book) => Math.min(HAND, maxHcm / b.page.h)
    const selBook = sel >= 0 ? books[sel] : null
    const K = selBook ? kOf(selBook) : HAND
    const fcm = selBook ? (selBook.page.w * Math.cos(rad(fy)) + (spineCm[sel] ?? 0) * Math.sin(rad(fy)) + selBook.page.w * 0.3) * K : 0
    const othersCm = spineCm.reduce((s, t, i) => s + (i === sel ? 0 : t), 0)
    // one scale for every book: as large as the room allows, whichever book is in hand
    const widest = Math.max(...books.map((b, i) => (b.page.w * Math.cos(rad(fy)) + b.page.w * 0.3 + (spineCm[i] ?? 0)) * kOf(b) - (spineCm[i] ?? 0))) + spineCm.reduce((s, t) => s + t, 0)
    // under a finger a spine needs some width to be hit: on touch screens thin spines are drawn a little thicker
    const minSpine = Math.min(...spineCm)
    const padOf = (c: number) => (coarse ? Math.max(0, Math.round(30 - minSpine * c)) : 0)
    // the size the room's height gives, read without the map (spec rd-shelf 4.2, Designer decision), and the demo's fit
    const byH = (m.bare - 82) / maxHcm
    let cm = 0,
      pad = 0,
      byW = 0
    for (let k = 0; k < 2; k++) {
      byW = (m.W - 96 - nBooks * pad) / widest
      cm = clamp(Math.min(byH, byW), 5, 32)
      pad = padOf(cm)
    }
    // under 75 % of that the row is long: every book at the size the room gives, now with the map's slot taken
    const long = isLong(byW, byH)
    if (long) wide() // (made before the header is measured with it)
    if (setLong(long)) m = geo = measure()
    if (long) {
      cm = clamp((m.h - 82) / maxHcm, 5, 32)
      pad = padOf(cm)
    } else makeAll()
    size.cm = cm
    size.pad = pad
    const selIt = sel >= 0 ? bookAt(sel) : null
    each((it) => (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) && it.setSize(cm, pad))
    app.style.setProperty("--b3d-year", clamp(cm * 0.56, 7.5, 11).toFixed(1) + "px")
    app.style.removeProperty("--b3d-spine-cap")
    const gapPx = 2
    const total = othersCm * cm + pad * (nBooks - (selIt ? 1 : 0)) + fcm * cm + gapPx * (nBooks - 1)
    const ground = m.bottom - 52
    // a long lens, centred on the row: standing books show a sliver of their side, not a slab
    const cam = { P: ROW_P, ox: m.W / 2, oy: ground - maxHcm * cm * 0.56 }
    setCamera(stage, cam)
    const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - cam.ox) / cam.P) * 180) / Math.PI)
    // every place's width: a spine (Book3D's own sum, so a book not made yet has its width too), the book in hand shut
    const T = spineCm.map((t) => Math.max(8, Math.round(t * cm) + pad))
    let x = (m.W - total) / 2
    let from = 0 // a long row: how far the row has moved since the last layout (a book made now starts there)
    if (long) {
      const row = placesOf(T.map((t, i) => (i === sel && selIt ? (facingWidth(selIt, fy) + selIt.W * 0.3) * K : t)))
      const W = m.W
      const want =
        pin === "start"
          ? stopsOf(row, W).hi
          : pin === "end"
            ? stopsOf(row, W).lo
            : pin && "x" in pin
              ? clampStart(pin.x, row, W)
              : pin
                ? startFor(row, pin.i, pin.left, W)
                : null
      const x0 = want ?? clampStart(rowX ?? arriveAt(W) - (row.at[Math.max(0, sel)] ?? 0), row, W)
      from = rowX == null ? 0 : rowX - x0
      rowX = x = x0
      geo.row = { ...row, x: x0 }
      // the books in sight, and those the move brings past, are made; the others go (a move at once, as the
      // wheel's, brings nothing past: only the books in sight where the row lands are made)
      const [a, b] = seenRange(row, W, immediate ? x0 : x0 + from, x0)
      for (let i = a; i <= b; i++) {
        bookAt(i)
        clearTimeout(goneTimers.get(i))
        goneTimers.delete(i)
      }
      const [sa, sb] = seenRange(row, W, x0)
      each((_, i) => (i < sa || i > sb) && i !== sel && gone(i))
      room.dataset.place = (x0 + (row.at[Math.max(0, sel)] ?? 0)).toFixed(2)
      // the map: the frame holds the books whole in the box (`_shelf-row.js` `whole`)
      const whole = row.at.map((at, i) => x0 + at >= 0 && x0 + at + (row.w[i] ?? 0) <= W)
      const map = wide()
      map.frame(whole.indexOf(true), whole.lastIndexOf(true))
      map.hand(sel)
      map.years()
    } else delete room.dataset.place
    pin = null
    // open in the hand: the cover lifts to the left. The books on that side step aside, and when the
    // row has no more room there the open book and everything right of it move over instead
    let stepAside = 0,
      pushed = 0
    if (selIt && ajar) {
      let left = x
      for (let i = 0; i < sel; i++) left += (T[i] ?? 0) + gapPx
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
    const startX = x
    books.forEach((_, i) => {
      const it = items[i]
      if (!it) {
        x += (T[i] ?? 0) + gapPx // (a long row: a place out of sight, with no book made)
        return
      }
      if (fresh.delete(i) && long) {
        // made now: it stands where the row stood before this layout, and comes along with it
        const fx = x + (i < sel ? -stepAside : i > sel ? pushed : 0) + from + it.T / 2
        it.setPose("spine", { immediate: true })
        it.to({ x: fx, y: ground, sc: 1, z: 0, ry: spineRy(fx) }, { immediate: true })
      }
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
      it.cam = cam
      it.shadowK = 1
    })
    geo.ground = ground
    geo.cm = cm
    if (selIt) {
      // where the book stands when it is shut; the label does not move when it opens in the hand
      let bx = startX + selIt.W * K * 0.15
      for (let i = 0; i < sel; i++) bx += (T[i] ?? 0) + gapPx
      const lpad = parseFloat(getComputedStyle(labelEl).paddingLeft) || 28
      const width = Math.min(m.W - 2 * lpad, Math.max(facingWidth(selIt, fy) * K, 620))
      geo.label = { left: clamp(bx, lpad, m.W - lpad - width) - lpad, width }
    }
    if (immediate) placeLabel()
  }

  // strip: a slot a thumb can find for every book, and whether the strip is wider than the box (it runs sideways)
  const stripSlot = (W: number) => clamp(Math.floor((W - 2 * strip.side) / books.length), 44, 58)
  const stripRuns = () => stripSlot(app.clientWidth) * books.length + 2 * strip.side > app.clientWidth

  function layoutStrip(m: Geo, immediate: boolean) {
    const maxHcm = Math.max(...books.map((b) => b.page.h))
    // the row: every book a spine in a slot a thumb can find, as tall as its format, all of one thickness
    const n = books.length,
      k = m.rack
    const ground = k.bottom - strip.hintH
    const spineH = k.h - strip.hintH - RACK_TOP
    const cm = spineH / maxHcm
    const gapPx = 3
    const slot = (strip.slot = stripSlot(m.W))
    const total = slot * n
    strip.max = Math.max(0, total + 2 * strip.side - m.W)
    strip.scroll = clamp(strip.scroll, 0, strip.max)
    const x0 = strip.max ? strip.side - strip.scroll : (m.W - total) / 2
    m.strip = { x0, slot, top: k.top, h: ground - k.top + 8, ground }
    // only the spines whose slots reach within `SEEN` of the box are made (spec rd-shelf 2); the others go
    const a = clamp(Math.floor((-SEEN - x0) / slot), 0, n - 1),
      b = clamp(Math.floor((m.W + SEEN - x0) / slot), 0, n - 1)
    for (let i = a; i <= b; i++) {
      bookAt(i)
      clearTimeout(goneTimers.get(i))
      goneTimers.delete(i)
    }
    each((_, i) => (i < a || i > b) && gone(i))
    const made = new Set(fresh) // (made since the last layout, here or by a pick)
    fresh.clear()
    each((it) => {
      const pad = slot - gapPx - Math.round(it.spineCm * cm)
      if (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) it.setSize(cm, pad)
    })
    app.style.setProperty("--b3d-year", spineH < 170 ? "9px" : "10px")
    app.style.setProperty("--b3d-spine-cap", "38cqw") // spines this thick would carry very large titles
    const rackCam = { P: ROW_P, ox: m.W / 2, oy: ground - spineH * 0.56 }
    setCamera(stage, rackCam)
    const spineRy = (cx: number) => 90 - 0.88 * ((Math.atan((cx - rackCam.ox) / rackCam.P) * 180) / Math.PI)
    each((it, i) => {
      const sx = x0 + i * slot + gapPx / 2
      it.cam = rackCam
      it.slot = { x: sx, w: it.T }
      it.spineRy = spineRy(sx + it.T / 2)
      it.shadowK = 1
      if (made.has(i) && sel >= 0) {
        // made now: it stands in its slot at once, a spine like the others
        it.setPose("spine", { immediate: true })
        it.to({ x: sx + it.T / 2, y: ground, sc: 1, z: 0, ry: it.spineRy }, { immediate: true })
      } else if (!it.busy) it.to({ x: sx + it.T / 2, y: ground, sc: 1, z: 0, ...(it.pose === "spine" ? { ry: it.spineRy } : null) }, { immediate })
    })
    // the map in the band: the frame holds the spines whole in the strip
    if (strip.max) {
      const map = phone()
      map.frame(clamp(Math.ceil(-x0 / slot), 0, n - 1), clamp(Math.floor((m.W - x0) / slot) - 1, 0, n - 1))
      map.hand(sel)
    }

    // the book in hand: about three quarters of the box's width, or as tall as its room
    const fy = FACE()
    const heroCam = { P: 2000, ox: m.W / 2, oy: m.top + m.h * 0.5 }
    setCamera(handStage, heroCam)
    setCamera(outStage, heroCam)
    if (outgoing) outgoing.cam = heroCam
    const h = inHand()
    if (h) {
      const b = h.book,
        padT = 16,
        padB = 20
      const fwCm = b.page.w * Math.cos(rad(fy)) + h.spineCm * Math.sin(rad(fy))
      const hcm = clamp(Math.min((m.W * 0.74) / fwCm, (m.h - padT - padB) / b.page.h), 3, 26)
      if (Math.abs(h.cm - hcm) > 0.01 || h.pad) h.setSize(hcm)
      h.cam = heroCam
      // (a box turned to this form finds the book not yet on the page)
      if (!h.el.isConnected && !h.busy) {
        handStage.append(h.el)
        h.setPose("facing", { immediate: true })
        immediate = true
      }
      h.setShadow(1)
      const free = Math.max(0, m.h - padT - padB - h.H)
      const hy = m.bottom - padB - free * 0.3
      const wf = facingWidth(h, fy)
      m.hand = { x: (m.W - wf) / 2 + (h.T / 2) * Math.sin(rad(fy)), y: hy, ry: fy }
      if (ajar) {
        const half = h.W * Math.cos(rad(PILE_OPEN.ry))
        const lean = h.W * Math.sin(rad(-PILE_OPEN.ry))
        let kk = 1
        for (let r = 0; r < 3; r++) kk = clamp(((m.W - 56) * (2000 - lean * kk)) / (2 * half * 2000), 0.3, 1.3)
        kk = Math.min(kk, (m.h - padT) / (h.H * 1.1))
        h.slot = { x: 10, w: m.W - 20 }
        if (!h.busy) h.to({ x: m.W / 2, y: hy, sc: kk }, { immediate })
      } else {
        h.slot = { x: (m.W - wf) / 2, w: wf }
        if (!h.busy) h.to({ x: m.hand.x, y: hy, sc: 1 }, { immediate })
      }
      m.ground = hy
      m.cm = hcm
    }
    m.label = null
    placeLabel()
  }

  function layoutPile(m: Geo, immediate: boolean) {
    const items = makeAll()
    const selIt = items[sel] || null
    const maxHcm = Math.max(...books.map((b) => b.page.h))
    // pile: the book in hand stands on top; the others lie flat below it, spines to the front
    const fy = FACE()
    // lying books run the width of the box, and each is thick enough to be a target for a finger
    // where the box has the height for it
    const cm = clamp((m.W - 30) / (maxHcm * 1.05), 4, 19)
    const lying = Math.max(1, items.length - (selIt ? 1 : 0))
    // (a finger needs 44 px; only a box too short to also show the book in hand gets less).
    // A short box gives its margins to the books: the eye sits lower, so the pile's top needs less clearance.
    const tight = m.h < 560
    const camUp = tight ? 36 : maxHcm * cm * 0.55 // how far above the pile's top the eye is
    const edge = tight ? 8 : 16,
      gap = tight ? 6 : 14
    const clearOf = (it: Item | undefined) => (it ? (it.W * (camUp + 30)) / (2000 - it.W) : 16)
    const thick = clamp((m.h - 2 * edge - gap - (tight ? 10 : 30) - 150) / lying, 24, 44)
    const pad = Math.max(0, Math.round(thick - Math.min(...items.map((it) => it.spineCm)) * cm))
    for (const it of items) if (Math.abs(it.cm - cm) > 0.01 || it.pad !== pad) it.setSize(cm, pad)
    app.style.setProperty("--b3d-year", "10px")
    app.style.setProperty("--b3d-spine-cap", "35cqw")
    const sumT = items.reduce((s, it, i) => s + (i === sel ? 0 : it.T), 0)
    const pileBottom = m.bottom - edge
    // the book in hand stands just above the pile and takes the room that is left
    const pileTop = pileBottom - sumT
    // (the top book of the pile shows its cover from above; the gap clears it)
    const topIt = items.find((_, i) => i !== sel)
    const handGround = pileTop - gap - clearOf(topIt)
    const handRoom = handGround - (m.top + edge)
    const K = selIt ? clamp(Math.min(handRoom / (selIt.H * 1.03), (m.W - 40) / facingWidth(selIt, fy)), 0.4, 1.3) : 1
    setCamera(stage, { P: 2000, ox: m.W / 2, oy: handGround - camUp })
    let y = pileBottom
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]
      if (!it) continue
      if (i === sel) {
        it.shadowK = 1
        if (ajar) {
          const half = it.W * Math.cos(rad(PILE_OPEN.ry))
          // both edges lean towards the viewer and grow in perspective; fit the grown width to the box
          const lean = it.W * Math.sin(rad(-PILE_OPEN.ry))
          let k = 1
          for (let r = 0; r < 3; r++) k = clamp(((m.W - 56) * (2000 - lean * k)) / (2 * half * 2000), 0.3, 1.3)
          k = Math.min(k, handRoom / (it.H * 1.1))
          it.slot = { x: 10, w: m.W - 20 }
          if (!it.busy) it.to({ x: m.W / 2, y: handGround, sc: k }, { immediate })
          continue
        }
        const wf = facingWidth(it, fy) * K
        const left = (m.W - wf) / 2
        it.slot = { x: left, w: wf }
        if (!it.busy) it.to({ x: left + ((it.T * K) / 2) * Math.sin(rad(fy)), y: handGround, sc: K }, { immediate })
        continue
      }
      const jitter = ((((i * 37) % 11) - 5) * cm * 0.09)
      it.slot = { x: 0, w: 0, y: y - it.T, h: it.T }
      if (!it.busy) it.to({ x: m.W / 2 + it.H / 2 + jitter, y: y - it.T / 2, sc: 1 }, { immediate })
      it.shadowK = y === pileBottom ? 1 : 0
      y -= it.T
    }
    m.ground = handGround
    m.cm = cm
    m.label = null
    placeLabel()
  }

  function applyPoses({ immediate = false } = {}) {
    if (mode === "strip") {
      each((it, i) => {
        it.setPose("spine", { immediate })
        it.to({ ry: it.spineRy ?? 90, z: 0, lift: i === sel ? RAISE : 0 }, { immediate })
      })
      const h = inHand()
      if (h && !h.busy) {
        h.setPose(ajar ? "ajar" : "facing", { immediate })
        h.to(ajar ? PILE_OPEN : { ry: FACE() }, { immediate })
        h.to({ z: 0 }, { immediate })
      }
      return
    }
    each((it, i) => {
      const pose = i === sel ? (ajar ? "ajar" : "facing") : mode === "row" ? "spine" : "pile"
      it.setPose(pose, { immediate })
      if (pose === "spine") it.to({ ry: it.spineRy ?? 90 }, { immediate })
      if (i === sel && mode === "row" && pose === "ajar" && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan }, { immediate })
      if (i === sel && mode === "pile" && pose === "facing") it.to({ ry: FACE() }, { immediate })
      if (i === sel && mode === "pile" && pose === "ajar") it.to(PILE_OPEN, { immediate })
      it.to({ z: i === sel && mode === "row" ? 34 : 0 }, { immediate })
    })
  }

  /* ───────────────────────── choosing a book ───────────────────────── */

  function clearTimers(it: Item) {
    for (const t of it.timers || []) clearTimeout(t)
    it.timers = []
  }
  const later = (it: Item, ms: number, fn: () => void) => (it.timers ||= []).push(setTimeout(fn, REDUCED ? 0 : ms))

  // strip: the book in hand is changed for another. The old one drops back and turns away on a layer under the
  // new one, which comes forward; a thumb that moves on before they are done takes over from where they are, and
  // there are never more than these two on the page.
  let outgoing: Item | null = null,
    outTimer: ReturnType<typeof setTimeout> | undefined
  function dropHand(h: Item) {
    clearTimers(h)
    h.setShadow(0)
    h.el.remove()
    h.el.style.visibility = ""
    h.busy = false
    h.unmountLeaves()
    h.setPose("facing", { immediate: true })
  }
  function swapHand(was: number, i: number, { instant, dir }: { instant: boolean; dir: number }) {
    const h = handOf(i),
      old = was >= 0 ? hands.get(was) : undefined
    clearTimeout(outTimer)
    if (outgoing && outgoing !== h) dropHand(outgoing)
    outgoing = null
    if (old && old !== h && old.el.isConnected) {
      if (instant || REDUCED) dropHand(old)
      else {
        outgoing = old
        clearTimers(old)
        old.setShadow(0)
        fast(old, true)
        outStage.append(old.el)
        old.setPose("facing")
        old.to({ x: old.p.x.t - dir * 30, y: old.p.y.t + 10, z: -280, ry: FACE() + 24 * dir, sc: 1 })
        outStage.classList.remove("is-leaving")
        void outStage.offsetWidth
        outStage.classList.add("is-leaving")
        outTimer = after(() => {
          if (outgoing === old) outgoing = null
          dropHand(old)
        }, 230)
      }
    }
    const fresh = !h.el.isConnected // (one that was on its way out turns round where it is)
    clearTimers(h)
    if (h.el.parentNode !== handStage) handStage.append(h.el)
    return fresh
  }
  function arrive(h: Item, { instant, fresh, dir }: { instant: boolean; fresh: boolean; dir: number }) {
    const r = geo?.hand
    if (!r) return
    h.setShadow(1)
    if (instant || REDUCED) {
      h.setPose("facing", { immediate: true })
      h.to({ x: r.x, y: r.y, z: 0, ry: r.ry, sc: 1, lift: 0, tip: 0, out: 0 }, { immediate: true })
      return
    }
    fast(h, true)
    if (fresh) {
      h.setPose("facing", { immediate: true })
      h.to({ x: r.x + dir * 24, y: r.y + 8, z: -150, ry: r.ry - 12 * dir, sc: 1, lift: 0, tip: 0, out: 0 }, { immediate: true })
    } else h.setPose("facing")
    h.to({ x: r.x, y: r.y, z: 0, ry: r.ry, sc: 1 })
  }
  // strip: where the row must stand for the chosen spine, and a little of its neighbours, to be in the box
  function scrollFor(i: number) {
    if (!strip.max) return 0
    const { slot, side, max } = strip,
      W = geo ? geo.W : app.clientWidth
    const stops = [...Array(Math.ceil(max / slot)).keys()].map((j) => j * slot).concat(max)
    const hi = Math.max(0, side + i * slot - slot * 0.6),
      lo = side + (i + 1) * slot + slot * 0.6 - W
    let v = strip.scroll
    if (v > hi) v = Math.max(...stops.filter((p) => p <= hi), 0)
    if (v < lo) v = Math.min(...stops.filter((p) => p >= lo), max)
    return clamp(v, 0, max)
  }
  // While a thumb is on the row it moves one spine at a time, however far the thumb has run; a thumb held at the
  // end of the box keeps the row coming. Says whether the row moved.
  function keepInView(): boolean {
    clearTimeout(strip.timer)
    const want = scrollFor(sel)
    if (want === strip.scroll) return false
    if (!slide) {
      strip.scroll = want
      return true
    }
    const wait = 260 - (performance.now() - strip.t)
    if (wait <= 0) {
      strip.scroll = clamp(want, strip.scroll - strip.slot, strip.scroll + strip.slot)
      strip.t = performance.now()
    }
    strip.timer = after(
      () => {
        if (!slide) return
        const before = sel
        slideTo(slide.lx, slide.ly) // the row has moved under a thumb that has not: another spine may be under it now
        if (sel === before && keepInView()) layout()
      },
      wait > 0 ? wait : 260,
    )
    return wait <= 0
  }

  function select(i: number, { instant = false, dir = 0, edge }: { instant?: boolean; dir?: number; edge?: "start" | "end" } = {}) {
    i = clamp(i, 0, books.length - 1)
    decideMode()
    // a long row: the book comes to hand where its place stands and the row follows; Home and End take it to its end
    const r = mode === "row" ? geo?.row : undefined
    pin = r ? (edge ?? { i, left: r.x + (r.at[i] ?? 0) }) : null
    if (i === sel) {
      if (pin && edge) layout({ immediate: instant })
      pin = null
      return
    }
    const was = sel
    const prev = items[sel],
      next = bookAt(i)
    sel = i
    ajar = false
    hush(instant ? 300 : 900)
    clearTimeout(ajarTimer)
    clearTimeout(closeTimer)
    if (mode === "strip") {
      const h = handOf(i)
      const d = dir || Math.sign(i - was) || 1
      const fresh = swapHand(was, i, { instant, dir: d })
      keepInView()
      layout({ immediate: instant })
      arrive(h, { instant, fresh, dir: d })
      if (instant) applyPoses({ immediate: true })
      else if (!slide) calm()
      // its pages and its large cover are fetched once the thumb has stopped on it
      later(h, 320, () => {
        if (hands.get(sel) !== h) return
        h.mountLeaves()
        h.sharpen()
      })
      warmFirst(next.book)
      wash(next.book.cover.wash || next.book.color)
      label(next.book, instant || !!slide)
      syncHits()
      return
    }
    layout({ immediate: instant })
    if (instant) {
      applyPoses({ immediate: true })
    } else {
      if (prev) {
        // the book in hand goes back: turn, then slide in
        clearTimers(prev)
        prev.setPose(mode === "row" ? "spine" : "pile")
        later(prev, 700, () => prev.unmountLeaves())
        if (mode === "row") prev.to({ ry: prev.spineRy ?? 90 })
        prev.to({ z: mode === "row" ? prev.W * 0.34 : prev.W * 0.5, tip: 0, out: 0 })
        later(prev, 230, () => prev.to({ z: 0 }))
      }
      // the chosen one comes out towards you, then turns to face you
      clearTimers(next)
      next.to({ z: next.W * (mode === "row" ? 0.62 : 0.7), tip: 0, out: 0 })
      later(next, 110, () => {
        next.setPose("facing")
        if (mode === "pile") next.to({ ry: FACE() })
      })
      later(next, 380, () => next.to({ z: mode === "row" ? 34 : 0 }))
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

  const hitEls = books.map((_, i) => {
    const b = document.createElement("button")
    b.className = "ps-hit"
    b.type = "button"
    b.hidden = true // until its book is made
    b.dataset.i = String(i)
    hits.append(b)
    return b
  })
  // strip: the book that faces you has a button of its own, first in the tab order; its spine keeps one in the row
  const handHit = document.createElement("button")
  handHit.className = "ps-hit is-hand"
  handHit.type = "button"
  handHit.dataset.i = "hand"
  const handHitEl = () => (mode === "strip" ? handHit : hitEls[sel])
  const isHand = (b: Element | null) => !!b && b === handHitEl()
  function syncHits() {
    const inStrip = mode === "strip"
    books.forEach((book, i) => {
      const b = hitEls[i]
      if (!b) return
      b.classList.toggle("is-facing", !inStrip && i === sel)
      if (inStrip && i === sel) b.setAttribute("aria-current", "true")
      else b.removeAttribute("aria-current")
      b.setAttribute("aria-label", inStrip ? `${book.title}, ${book.year}` : i === sel ? `Open ${book.title}` : `Pull out ${book.title}, ${book.year}`)
    })
    const selBook = sel >= 0 ? books[sel] : undefined
    if (selBook) handHit.setAttribute("aria-label", `Open ${selBook.title}`)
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
    if (mode === "strip") {
      // a spine's target is its whole slot, from above the tallest book down to the ground
      const s = geo?.strip
      if (!s) return
      hitEls.forEach((b, i) => putHit(b, { left: s.x0 + i * s.slot, top: s.top, width: s.slot, height: s.h }))
      const h = hands.get(sel)
      if (h && h.el.isConnected) putHit(handHit, h.rect())
      return
    }
    each((it, i) => {
      let r = it.rect()
      if (it.slot && i !== sel)
        r = mode === "row" ? { ...r, left: it.slot.x, width: it.slot.w } : { ...r, top: it.slot.y ?? r.top, height: it.slot.h ?? r.height }
      const hit = hitEls[i]
      if (hit) putHit(hit, r)
    })
  }
  const offFrame = onFrame(placeHits)
  off.push(() => void offFrame())

  // the wave: every book near the pointer tips out a little, as if a finger ran along the spines
  function wave(px: number, py: number) {
    const { x: X, y: Y } = local({ clientX: px, clientY: py })
    const s = geo?.strip
    if (mode === "strip" && s) {
      // the spine under the thumb is the chosen one and stands highest; its neighbours rise less
      each((it, i) => {
        const d = X - (s.x0 + (i + 0.5) * s.slot)
        const k = Y < s.top - 40 ? 0 : Math.exp(-(d * d) / (s.slot * s.slot * 1.3))
        it.to({ lift: i === sel ? RAISE : RAISE * 0.72 * k, out: 12 * k })
      })
      return
    }
    each((it, i) => {
      if (i === sel || it.busy || !it.slot) return
      let d: number, sigma: number
      if (mode === "row") {
        d = X - (it.slot.x + it.slot.w / 2)
        sigma = Math.max(34, it.T * 1.25)
        const r = it.rect()
        if (Y < r.top - 60 || Y > r.bottom + 40) d = 1e6
      } else {
        d = Y - ((it.slot.y ?? 0) + (it.slot.h ?? 0) / 2)
        sigma = Math.max(20, it.T * 1.2)
      }
      const k = Math.exp(-(d * d) / (sigma * sigma))
      if (mode === "row") it.to({ tip: 7.5 * k, out: 22 * k })
      else it.to({ out: 30 * k })
    })
  }
  function calm() {
    if (mode === "strip") return each((it, i) => it.to({ lift: i === sel ? RAISE : 0, tip: 0, out: 0 }))
    each((it, i) => i !== sel && !it.busy && it.to({ tip: 0, out: 0 }))
  }

  let ajarTimer: ReturnType<typeof setTimeout> | undefined, closeTimer: ReturnType<typeof setTimeout> | undefined, idleTimer: ReturnType<typeof setTimeout> | undefined
  function setAjar(on: boolean) {
    if (ajar === on || sel < 0) return
    ajar = on
    if (on) hintEl.classList.add("is-done")
    const it = inHand()
    if (!it) return
    fast(it, false)
    it.mountLeaves()
    layout()
    it.setPose(on ? "ajar" : "facing")
    if (mode !== "row") it.to(on ? PILE_OPEN : { ry: FACE() })
    else if (on && it.open) it.to({ ry: OPEN.ry, cover: it.open.cover, fan: OPEN.fan })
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
    while (hi > lo && (sample[hi] ?? -Infinity) > lastSpread) hi--
    if (lo < 0) lo = hi = 0
    const at = (lo + p * (hi - lo)) / it.N
    it.riffle(at, { loose: true })
    clearTimeout(idleTimer)
    idleTimer = after(() => ajar && it.riffle(clamp(Math.round(it.rp * it.N), lo, hi) / it.N), 240)
  }

  let drag: { x: number; y: number; lx: number; ly: number; t: number; scrub: boolean; id: number; timer?: ReturnType<typeof setTimeout> } | null = null
  let press: { id: number; x: number; y: number; far: boolean } | null = null
  let slide: { id: number; lx: number; ly: number } | null = null
  // strip: a thumb on the row. The spine under it is the chosen one, at once and all the way along.
  function slideTo(px: number, py: number) {
    const s = geo?.strip
    if (!s) return
    const i = clamp(Math.floor((local({ clientX: px, clientY: py }).x - s.x0) / s.slot), 0, books.length - 1)
    if (i !== sel) select(i)
    wave(px, py)
  }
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
      // (in the strip a quick sideways flick is the next book, so the cover waits a moment before it lifts)
      if (Math.abs(e.clientX - drag.x) > 8 && !drag.scrub && (mode !== "strip" || performance.now() - drag.t > 150)) {
        drag.scrub = true
        setAjar(true)
      }
      if (drag.scrub) thumb(e.clientX)
      return
    }
    if (slide && e.pointerId === slide.id) {
      slide.lx = e.clientX
      slide.ly = e.clientY
      slideTo(e.clientX, e.clientY)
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
      // a finger that has moved and then rests is thumbing through, not flicking
      if (mode === "strip")
        drag.timer = after(() => {
          if (!drag || drag.scrub || Math.abs(drag.lx - drag.x) <= 8) return
          drag.scrub = true
          setAjar(true)
          thumb(drag.lx)
        }, 170)
    } else if (!hand && mode === "strip") {
      if (e.pointerType === "mouse" && e.button !== 0) return
      slide = { id: e.pointerId, lx: e.clientX, ly: e.clientY }
      hintDone()
      try {
        b.setPointerCapture(e.pointerId)
      } catch {
        /* the pointer is gone already */
      }
      slideTo(e.clientX, e.clientY)
    } else if (!hand && e.pointerType !== "mouse") {
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }
      wave(e.clientX, e.clientY)
    }
  })
  let suppressClick = 0
  const endDrag = (e: PointerEvent) => {
    if (press) {
      if (press.far) suppressClick = performance.now()
      press = null
      after(calm, 140)
    }
    if (slide) {
      // the choice was made under the thumb; the tap that follows has nothing left to do
      slide = null
      suppressClick = performance.now()
      clearTimeout(strip.timer)
      if (keepInView()) layout()
      after(calm, 140)
    }
    if (!drag) return
    const was = drag
    drag = null
    clearTimeout(was.timer)
    if (mode === "strip" && e.type === "pointerup") {
      // a quick sideways flick across the book in hand: the next one, or the one before
      const dx = e.clientX - was.x,
        dy = e.clientY - was.y,
        ms = performance.now() - was.t
      if (Math.abs(dx) > 10) suppressClick = performance.now()
      if (ms < 340 && Math.abs(dx) >= 32 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
        clearTimeout(closeTimer)
        const to = sel + (dx < 0 ? 1 : -1)
        if (to >= 0 && to < books.length) select(to, { dir: dx < 0 ? 1 : -1 })
        else setAjar(false)
        return
      }
    }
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
    else if (mode === "strip") {
      // (a tap has already chosen under the thumb: this is the keyboard)
      const i = +(b.dataset.i ?? 0)
      if (i !== sel) select(i)
      else if (e.detail === 0) openBook(0)
    } else select(+(b.dataset.i ?? 0))
  })
  listen(openBtn, "click", () => openBook(ajar && inHand() ? (inHand()?.thumbView ?? 0) : 0))

  // A ring is drawn round a book only while the keyboard is being used to move between them; taking the mouse
  // or a finger to the page clears it. Keys are heard on the root (spec rd-shelf 2), not on the document.
  const KEYS_MOVE = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])
  listen(app, "keydown", (e) => KEYS_MOVE.has(e.key) && app.classList.add("is-kbd"), { capture: true })
  listen(app, "pointerdown", () => app.classList.remove("is-kbd"), { capture: true })
  listen(app, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (sheetOpen()) {
      if (e.key === "Escape") closeCredits()
      return
    }
    const on = document.activeElement
    const onHit = !!on && on.classList.contains("ps-hit") && on !== handHit
    const follow = () => onHit && hitEls[sel]?.focus({ preventScroll: true })
    // the pile stands up and down: ↓ is the next book, ↑ the one before (← → as everywhere)
    const fwd = mode === "pile" ? "ArrowDown" : "ArrowRight",
      back = mode === "pile" ? "ArrowUp" : "ArrowLeft"
    if (e.key === fwd || e.key === "ArrowRight") {
      select(sel + 1)
      follow()
      e.preventDefault()
    } else if (e.key === back || e.key === "ArrowLeft") {
      select(sel - 1)
      follow()
      e.preventDefault()
    } else if (e.key === "Home" || e.key === "End") {
      // the first and the last book to hand (spec rd-shelf 4.2); a long row goes to that end
      const end = e.key === "End"
      select(end ? books.length - 1 : 0, { edge: end ? "end" : "start" })
      follow()
      e.preventDefault()
    } else if (e.key === "Enter" && (on === app || onHit || on === handHit)) {
      const f = onHit ? +((on as HTMLElement).dataset.i ?? sel) : sel
      e.preventDefault()
      if (f === sel) openBook(0)
      else select(f)
    }
  })

  // A long row: the wheel moves it at once, 1 px per px of the larger delta, and it stops at its ends; the book in
  // hand stays in hand. Ctrl with the wheel is the browser's (spec rd-shelf 4.2, Designer decision).
  listen(
    app,
    "wheel",
    (e) => {
      const r = geo?.row
      if (e.ctrlKey || !r || mode !== "row" || sheetOpen()) return
      e.preventDefault()
      const d = wheelPx(e, geo?.W ?? app.clientWidth)
      if (!d) return
      pin = { x: r.x - d }
      layout({ immediate: true })
    },
    { passive: false },
  )

  /* ───────────────────────── the map (spec rd-shelf 4.3) ───────────────────────── */

  // the column under a pointer, in a map's own px
  const mapX = (map: { el: HTMLElement }, e: { clientX: number; clientY: number }) => local(e).x - local({ clientX: map.el.getBoundingClientRect().left, clientY: 0 }).x
  // the books the frame holds now
  const framed = () => {
    const r = geo?.row,
      s = geo?.strip,
      W = geo?.W ?? app.clientWidth
    if (mode === "row" && r) return r.at.filter((at, i) => r.x + at >= 0 && r.x + at + (r.w[i] ?? 0) <= W).length
    if (mode === "strip" && s) return Math.max(1, Math.floor((W - Math.max(0, s.x0)) / s.slot))
    return 1
  }
  // keys on the map (one stop, before the row): ← → the next book, Home / End the ends, Page Up / Down by the books
  // in the frame, Enter opens
  function hearMap(map: ShelfMap) {
    listen(map.el, "keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key
      if (k === "ArrowRight" || k === "ArrowLeft") select(sel + (k === "ArrowRight" ? 1 : -1))
      else if (k === "Home" || k === "End") select(k === "End" ? books.length - 1 : 0, { edge: k === "End" ? "end" : "start" })
      else if (k === "PageDown" || k === "PageUp") select(sel + (k === "PageDown" ? 1 : -1) * framed())
      else if (k === "Enter") openBook(0)
      else return
      e.preventDefault()
      e.stopPropagation()
    })
  }

  // A wide map: the pointer on a column lifts its tick and names the book at once; a press and release within 3 px
  // brings it to hand; a press that moves further drags the frame, the row moving with it at once, the book in hand
  // kept (spec rd-shelf 4.3, Designer decisions).
  // the row's start that puts the place at fractional index `f` (between two places, in proportion) at the box's left
  const placeAt = (r: RowPlaces, f: number) => {
    const n = r.at.length
    if (f <= 0) return f * ((r.w[0] ?? 0) + GAP)
    if (f >= n - 1) return (r.at[n - 1] ?? 0) + (f - n + 1) * ((r.w[n - 1] ?? 0) + GAP)
    const i = Math.floor(f)
    const a = r.at[i] ?? 0
    return a + (f - i) * ((r.at[i + 1] ?? 0) - a)
  }
  const indexOfPlace = (r: RowPlaces, v: number) => {
    const n = r.at.length
    if (v <= 0) return v / ((r.w[0] ?? 0) + GAP)
    let i = 0
    while (i < n - 1 && (r.at[i + 1] ?? Infinity) <= v) i++
    if (i >= n - 1) return n - 1 + (v - (r.at[n - 1] ?? 0)) / ((r.w[n - 1] ?? 0) + GAP)
    const a = r.at[i] ?? 0
    return i + (v - a) / ((r.at[i + 1] ?? 0) - a)
  }
  function hearWide(map: ShelfMap) {
    let press: { id: number; x: number; far: boolean; grab: number } | null = null
    listen(map.el, "pointerdown", (e) => {
      const r = geo?.row
      if (!r || mode !== "row" || (e.pointerType === "mouse" && e.button !== 0)) return
      e.preventDefault()
      try {
        map.el.setPointerCapture(e.pointerId)
      } catch {
        /* the pointer is gone already */
      }
      // where the frame was caught, in columns from the row's start at the box's left (outside the frame: its middle)
      const x = mapX(map, e) / map.step
      const first = r.at.findIndex((at, i) => r.x + at >= 0 && r.x + at + (r.w[i] ?? 0) <= (geo?.W ?? 0))
      const n = framed()
      const inside = first >= 0 && x >= first && x <= first + n
      press = { id: e.pointerId, x: e.clientX, far: false, grab: inside ? x - indexOfPlace(r, -r.x) : n / 2 }
    })
    listen(map.el, "pointermove", (e) => {
      if (!press || e.pointerId !== press.id) {
        if (mode === "row" && e.pointerType !== "touch") map.over(map.indexAt(mapX(map, e)))
        return
      }
      const r = geo?.row
      if (!r || (!press.far && Math.abs(e.clientX - press.x) <= 3)) return
      if (!press.far) {
        press.far = true
        map.el.classList.add("is-drag")
        map.over(-1)
      }
      pin = { x: -placeAt(r, mapX(map, e) / map.step - press.grab) }
      layout({ immediate: true })
    })
    const end = (e: PointerEvent) => {
      const p = press
      if (!p || e.pointerId !== p.id) return
      press = null
      map.el.classList.remove("is-drag")
      if (p.far || e.type !== "pointerup") return
      const i = map.indexAt(mapX(map, e))
      select(i)
      if (e.pointerType !== "touch") map.over(i)
    }
    listen(map.el, "pointerup", end)
    listen(map.el, "pointercancel", end)
    listen(map.el, "pointerleave", () => !press && map.over(-1))
  }

  // A phone's band: a thumb put on it and run along it brings the book under it to hand with the strip's own swap,
  // its spine kept in the strip's view (spec rd-shelf 4.3).
  function hearBand(map: ShelfMap) {
    let id: number | null = null
    const pick = (e: PointerEvent) => {
      const i = map.indexAt(mapX(map, e))
      if (i !== sel) select(i)
    }
    listen(band, "pointerdown", (e) => {
      if (mode !== "strip" || (e.pointerType === "mouse" && e.button !== 0)) return
      e.preventDefault()
      id = e.pointerId
      try {
        band.setPointerCapture(e.pointerId)
      } catch {
        /* the pointer is gone already */
      }
      pick(e)
    })
    listen(band, "pointermove", (e) => e.pointerId === id && pick(e))
    const end = (e: PointerEvent) => {
      if (e.pointerId === id) id = null
    }
    listen(band, "pointerup", end)
    listen(band, "pointercancel", end)
  }

  /* ───────────────────────── opening (the reader is item H4's) ───────────────────────── */

  function openBook(view = 0) {
    const it = inHand()
    if (!it) return
    opts.onOpen?.(it.book, view)
  }

  /* ───────────────────────── credits ───────────────────────── */

  // the sheet's list, filled only where the page has the sheet
  if (sheet) {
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
  // the sheet's three parts are written together or not at all (`pageMarkup`'s `credits`); with none, opening and
  // closing do nothing
  let openCredits = () => {}
  let closeCredits = () => {}
  if (sheet && creditsBtn && creditsX) {
    openCredits = () => {
      sheet.hidden = false
      creditsX.focus({ preventScroll: true })
    }
    closeCredits = () => {
      sheet.hidden = true
      creditsBtn.focus({ preventScroll: true })
    }
    listen(creditsBtn, "click", openCredits)
    listen(creditsX, "click", closeCredits)
    listen(sheet, "click", (e) => {
      if (e.target === sheet) sheet.hidden = true
    })
  }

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
    if (dead) return
    const want = opts.start?.link ?? ""
    let first = books.findIndex((b) => linkOf(b) === want)
    if (first < 0) first = books.findIndex((b) => b.slug === want)
    const lost = !!want && first < 0 // a link to a book not on the shelf: the newest in hand, and the message
    if (first < 0) first = 0

    decideMode()
    syncHits()
    const firstBook = books[first]
    if (firstBook) labelText(firstBook) // gives the label its height before the room is measured
    select(first, { instant: true })
    const seenFirst = [inHand()?.frontOut, ...items.filter((it, i) => !!it && (mode === "strip" || i !== first)).map((it) => it?.el.querySelector(".ps-b3d-spine"))].filter(
      (el): el is HTMLElement => !!el,
    )
    await Promise.race([Promise.all(seenFirst.map((el) => decoded(el, 1400))), new Promise((r) => setTimeout(r, 1400))])
    if (dead) return
    // a scenario's start along a long row: the place of the book in hand, the book the pointer rests on in the map
    const s0 = opts.start
    if (s0?.place != null && mode === "row" && geo?.row) pin = { i: sel, left: s0.place }
    layout({ immediate: true })
    if (s0?.over != null && mode === "row" && geo?.row) wide().over(books.findIndex((b) => b.title === s0.over))
    applyPoses({ immediate: true })
    placeHits()
    hush(700)
    if (opts.hold === "loading") {
      app.classList.add("is-held") // the shelf is never whole: the paper only
      return
    }
    if (!REDUCED) {
      const rest = (i: number) => (mode === "strip" && i === sel ? RAISE : 0)
      each((it, i) => {
        it.to({ lift: rest(i) + 10 + ((i * 7) % 4) * 5 }, { immediate: true })
        after(() => it.to({ lift: rest(i) }), 90 + i * 38)
      })
      const h = inHand()
      if (mode === "strip" && h) {
        h.to({ lift: 14 }, { immediate: true })
        after(() => h.to({ lift: 0 }), 60)
      }
    }
    // strip: the other books are made ready to face you before the thumb asks for them
    // (those whose spines are made: a long strip makes only the spines in sight)
    books.forEach((_, i) => after(() => mode === "strip" && !dead && items[i] && handOf(i), 200 + i * 40))
    app.classList.add("is-ready")
    const held = opts.start?.held
    if (lost) opts.say?.(LOST_LINK, { ...(held !== undefined && { held }) })
    const s = opts.start
    const focusEl = s?.focus != null ? hitEls[s.focus] : undefined
    if (focusEl) {
      app.classList.add("is-kbd")
      focusEl.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    } else if (host.closest(".pk-full")) app.focus({ preventScroll: true }) // full view: the keys are the shelf's
    if (s?.credits) openCredits() // a page without the sheet: nothing opens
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
      for (const it of [...items, ...hands.values()]) {
        if (!it) continue
        clearTimers(it)
        it.destroy()
      }
      app.remove()
      root.destroy()
    },
  }
}
