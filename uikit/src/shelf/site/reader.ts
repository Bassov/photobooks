// Reader: the open book, filling the box. Port of the Studio's shelf/reader.js, every number unchanged, as accepted
// (All pages and Copy link) with this stage's Play and Full screen (item H8: `play.ts`, `fullscreen.ts`; Play first,
// Full screen last, spec rd-shelf 3) and zoom (item H9: `zoom.ts`). One spring drives everything: a position q along
// the sequence of views (or of pages on a narrow box). Between two positions a stiff leaf turns about the gutter and,
// on a narrow box, the view pans across the spread. The box rule (spec rd-shelf 2): the reader is drawn in the site's
// root and reads its box, never the window's; keys are heard on the root. The Preview's form (item H10, `form:
// "preview"`, spec rd-shelf 4.7): the way back reads `Close the book` and there is no `Copy link`.
import "./reader.css"
import { askAgain } from "./arrive"
import { pagesTotal, renderViewSide, spreadPages, viewLabel, viewsOf, zoomFiles, type View } from "./book3d"
import { dropFaces, renderCover, renderSpread, type Book, type FaceOf, type PhotosById } from "./engine"
import { createFullscreen, moved } from "./fullscreen"
import { createPlay } from "./play"
import { siteRoot } from "./root"
import { createZoom, STEP, type Rect } from "./zoom"

/** Under this box width the bar's middle column cannot hold a title beside four worded commands: they take the
 *  narrow form, icon only (spec rd-shelf 4.4, Designer decision). */
const WORDS_FROM = 1180

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const h = (tag: string, cls?: string | null, html?: string | null): HTMLElement => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (html != null) e.innerHTML = html
  return e
}
const ICON = {
  back: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8H4M7.5 4.5 4 8l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grid: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 3.5h4.5v3.5H2.5zM9 3.5h4.5v3.5H9zM2.5 9h4.5v3.5H2.5zM9 9h4.5v3.5H9z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  share:
    '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6.6 9.4 9.4 6.6M7 4.6l1-1a2.4 2.4 0 0 1 3.4 3.4l-1 1M9 11.4l-1 1A2.4 2.4 0 0 1 4.6 9l1-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  next: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
}

const hexOf = (hex: string) => parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16)
const lumOf = (hex: string) => {
  const n = hexOf(hex)
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255)
}
/** The dark the book is read in: the book's own hue, kept dark. A grey book gets a neutral room. */
export function roomOf(hex: string): [string, string] {
  const n = hexOf(hex)
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn
  let hue = 0
  if (d > 0.001) {
    if (mx === r) hue = ((g - b) / d + 6) % 6
    else if (mx === g) hue = (b - r) / d + 2
    else hue = (r - g) / d + 4
    hue *= 60
  }
  const l = (mx + mn) / 2
  const sat = d < 0.001 ? 0 : d / (1 - Math.abs(2 * l - 1))
  if (sat < 0.07) return ["hsl(60 3% 15%)", "hsl(60 4% 6.5%)"]
  const s1 = Math.round(Math.min(58, Math.max(34, sat * 100 * 0.9)))
  return [`hsl(${hue.toFixed(0)} ${s1}% 19%)`, `hsl(${hue.toFixed(0)} ${Math.round(s1 * 0.85)}% 7.5%)`]
}

interface CapBox {
  l: number
  r: number
  t: number
  b: number
}
// the boxes of the captions on one page of a spread, in the spread's own layout
function captionBoxes(sp: HTMLElement, mine: (n: HTMLElement) => boolean): CapBox[] {
  return [...sp.querySelectorAll<HTMLElement>(".ps-pb-caption")].filter(mine).map((c) => {
    const fs = parseFloat(getComputedStyle(c).fontSize) || 10
    const w = Math.min((c.textContent ?? "").length * fs * 0.61, Math.max(c.offsetWidth, c.scrollWidth)) // the caption face is monospaced
    const l = c.classList.contains("is-end") ? c.offsetLeft + c.offsetWidth - w : c.offsetLeft
    const t = c.offsetTop - (c.classList.contains("is-foot") ? c.offsetHeight : 0)
    return { l, r: l + w, t, b: t + c.offsetHeight }
  })
}
// a page number a caption runs into is hidden (all of them on a page brought closer)
function hideFolios(sp: HTMLElement, mine: (n: HTMLElement) => boolean, caps: CapBox[], zoomed: boolean) {
  for (const fo of sp.querySelectorAll<HTMLElement>(".ps-pb-folio")) {
    if (!mine(fo)) continue
    const t = fo.offsetTop + fo.offsetHeight / 2,
      clear = fo.offsetHeight * 1.2
    const hit = caps.some((c) => c.l < fo.offsetLeft + fo.offsetWidth + clear && c.r > fo.offsetLeft - clear && c.t < t + fo.offsetHeight + clear && c.b > t - clear)
    fo.style.visibility = hit || zoomed ? "hidden" : ""
  }
}
// keys of the reader (keydown on its root)
const isTurnKey = (k: string) => k === "ArrowRight" || k === "ArrowLeft" || k === "PageDown" || k === "PageUp" || k === " " || k === "Home" || k === "End"
const isOnKey = (k: string, e: KeyboardEvent) => k === "ArrowRight" || k === "PageDown" || (k === " " && !(e.target as Element).closest?.("button"))

type Side = "L" | "R" | "B"
interface Entry {
  v: number
  side: Side
}
interface Geom {
  W: number
  H: number
  narrow: boolean
  short: boolean
  bar: number
  foot: number
  footTop: number | null
  mx: number
  pageW: number
  pageH: number
  Z: number
  zooms: Map<string, { z: number; bc: number }> | null
  inset: number
  cy: number
  availW: number
  availH: number
  hingeX?: number
  s?: number
}
interface Drag {
  id: number
  xs: number
  ys: number
  moved: boolean
  dead: boolean
  pts: { x: number; t: number }[]
  x0?: number
  lo?: number
  hi?: number
  home?: number
  xg?: number
  f0?: number
  r?: number
}

export interface ReaderOptions {
  photosById: PhotosById
  author: string
  creditOf: (book: Book) => string
  /** Shelf or Close the book: the reader asks to be closed at this view. */
  onClose?: (view: number) => void
  /** The end card's next book. */
  onNext?: () => void
  nextOf?: (book: Book) => Book | undefined
  /** The site's message (`toast.ts`). */
  toast?: (text: string) => void
  /** The page allows full screen (`document.fullscreenEnabled`; a scenario of a browser without it says false). */
  fullscreen?: boolean
  /** What goes full screen; default the site's root `host`. */
  fullRoot?: HTMLElement | undefined
  /** The view on the screen changed (the counter's view: a turn, a jump, the book opened). */
  onView?: (view: number) => void
  /** `site`: the published shelf's reader. `preview`: the editor's Preview (spec rd-shelf 4.7): there is no shelf
   *  to go back to and nothing to share yet, so the way back reads `Close the book` and `Copy link` is absent. */
  form?: "site" | "preview"
  /** The book's pages as their owner draws them (`SideOptions.face`); dropped faces are disposed. */
  face?: FaceOf
}

export interface Reader {
  open: (book: Book, view: number) => void
  /** Resolves when the pages about to be shown are decoded, so the swap never shows an empty frame. */
  ready: (ms?: number) => Promise<unknown>
  reveal: () => void
  close: () => void
  /** The pages go dark (the room stays): the shelf is about to hand over another book. */
  leave: () => Promise<void>
  /** Every spread at once (`G`), or back to the book. */
  showGrid: (on: boolean) => void
  /** Play from here; `hold`: the wait's line stands at that part until the pointer first moves over the site. */
  play: (hold?: number) => void
  /** A scenario's full screen, shown without asking the browser: the bar up (held until a move), or at rest. */
  showFull: (state: "on" | "rest") => void
  /** A scenario's zoom: `z` with the point `at` of the spread (0..1 across, down) in the box's middle. */
  zoom: (z: number, at?: readonly [number, number]) => void
  /** What Esc does in the reader, one layer a press: All pages, full screen, zoom, then the book. For a host that
   *  hears Esc before the reader's root does (the Preview's layer, spec rd-shelf 4.7). */
  escape: () => void
  readonly isOpen: boolean
  readonly view: number
  destroy: () => void
}

/** Build the reader into the site's root `host` (`.pk-site`): its dark room `.ps-reader` and its front. */
export function createReader(
  host: HTMLElement,
  { photosById, author, creditOf, onClose, onNext, nextOf, toast, fullscreen = document.fullscreenEnabled, fullRoot = host, onView, form = "site", face }: ReaderOptions,
): Reader {
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches
  const COARSE = matchMedia("(pointer: coarse)").matches
  const box = siteRoot(host)
  let book: Book | null = null,
    views: View[] = [],
    seq: Entry[] = [],
    single = false,
    g: Geom | null = null
  let isOpen = false,
    revealed = false,
    raf = 0,
    last = 0,
    dead = false
  const q = { x: 0, v: 0, t: 0, held: false }
  const cache = new Map<string, HTMLElement>()
  let drag: Drag | null = null,
    drawnKey = "",
    gridBuilt = false
  // a jump of several spreads is one leaf turning from here straight to there
  let hop: { from: number; to: number } | null = null,
    hopToken = 0,
    backOn = 0,
    turnTold = false,
    turnTimer: ReturnType<typeof setTimeout> | undefined,
    closeTimer: ReturnType<typeof setTimeout> | undefined,
    tidyGen = 1
  const tidied = new WeakMap<HTMLElement, number>()
  const keyOf = new WeakMap<HTMLElement, string>()
  const off: (() => void)[] = []
  const listen = <K extends keyof HTMLElementEventMap>(el: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
    el.addEventListener(ev, fn, o)
    off.push(() => el.removeEventListener(ev, fn, o))
  }

  /* ── DOM (built once) ── */
  const root = h("div", "ps-reader", `<div class="ps-rd-back"><i></i><i></i></div>`)
  root.hidden = true
  const front = h("div", "ps-reader-front")
  front.hidden = true
  front.innerHTML = `
    <div class="ps-rd-bar">
      <button class="ps-rd-btn ps-rd-close" type="button">${ICON.back}<span>Shelf</span></button>
      <p class="ps-rd-title"></p>
      <div class="ps-rd-tools">
        <button class="ps-rd-btn ps-rd-grid-btn" type="button" aria-label="All pages">${ICON.grid}<span>All pages</span></button>
        <button class="ps-rd-btn ps-rd-share" type="button" aria-label="Copy link">${ICON.share}<span>Copy link</span></button>
      </div>
    </div>
    <div class="ps-rd-area">
      <div class="ps-rd-cam">
        <div class="ps-rd-book">
          <div class="ps-rd-half ps-rd-l"><div class="ps-rd-pg"></div><i class="ps-rd-cast"></i></div>
          <div class="ps-rd-half ps-rd-r"><div class="ps-rd-pg"></div><i class="ps-rd-cast"></i></div>
          <div class="ps-rd-leaf"><div class="ps-rd-face ps-rd-ff"><div class="ps-rd-pg"></div><i class="ps-rd-dim"></i></div><div class="ps-rd-face ps-rd-fb"><div class="ps-rd-pg"></div><i class="ps-rd-dim"></i></div></div>
          <div class="ps-rd-end" hidden>
            <p class="ps-rd-end-k">End of the book</p>
            <button class="ps-rd-pill ps-rd-end-close" type="button">Close the book</button>
            <button class="ps-rd-next" type="button"><span class="ps-rd-next-c" aria-hidden="true"></span><span class="ps-rd-next-k">Next on the shelf</span><span class="ps-rd-next-t"></span>${ICON.next}</button>
          </div>
        </div>
      </div>
    </div>
    <div class="ps-rd-foot">
      <div class="ps-rd-strip" role="tablist" aria-label="Spreads"></div>
      <p class="ps-rd-num" aria-live="polite"></p>
      <p class="ps-rd-turn" hidden>Turn the screen sideways to see whole spreads</p>
    </div>
    <div class="ps-rd-grid" hidden><div class="ps-rd-grid-in"></div></div>`
  front.tabIndex = -1
  if (form === "preview") {
    // the Studio's editor/preview.js `ensureReader`: the way back's word, and no Copy link
    const back = front.querySelector(".ps-rd-close span")
    if (back) back.textContent = "Close the book"
    front.querySelector(".ps-rd-share")?.remove()
  }
  host.append(root, front)
  const $ = (s: string) => front.querySelector<HTMLElement>(s) as HTMLElement
  const backs = [...root.querySelectorAll<HTMLElement>(".ps-rd-back i")]
  const area = $(".ps-rd-area"),
    cam = $(".ps-rd-cam"),
    bookEl = $(".ps-rd-book"),
    leafEl = $(".ps-rd-leaf")
  const hold = { l: $(".ps-rd-l .ps-rd-pg"), r: $(".ps-rd-r .ps-rd-pg"), ff: $(".ps-rd-ff .ps-rd-pg"), fb: $(".ps-rd-fb .ps-rd-pg") }
  const castL = $(".ps-rd-l .ps-rd-cast"),
    castR = $(".ps-rd-r .ps-rd-cast"),
    dimF = $(".ps-rd-ff .ps-rd-dim"),
    dimB = $(".ps-rd-fb .ps-rd-dim")
  const turnEl = $(".ps-rd-turn"),
    nextC = $(".ps-rd-next-c"),
    nextBtn = front.querySelector<HTMLButtonElement>(".ps-rd-next") as HTMLButtonElement
  const strip = $(".ps-rd-strip"),
    num = $(".ps-rd-num"),
    endEl = $(".ps-rd-end"),
    gridEl = $(".ps-rd-grid"),
    gridIn = $(".ps-rd-grid-in")
  const cur = () => book as Book
  const geo = () => g as Geom

  /* ── Play and Full screen (item H8) ── */
  // built before the reader's own key listener: a key that wakes the bar at rest goes no further
  const full = createFullscreen({ root: fullRoot, front, active: () => isOpen, enabled: fullscreen })
  const play = createPlay({
    atRest: () => revealed && gridEl.hidden && !hop && !q.held && q.x === q.t && !drag?.moved,
    atEnd: () => seq.length > 0 && entryAt(Math.round(q.t)).v === views.length - 1,
    next: () => step(1),
    restart: () => jump(0),
    tab: () => strip.querySelector<HTMLElement>(".ps-rd-tab.on"),
  })
  const tools = $(".ps-rd-tools"),
    foot = $(".ps-rd-foot")
  // a phone: Play stands at the counter under the strip, 2 px from it (spec rd-shelf 3, the Studio's `.sk-count`;
  // `ps-rd-count`, since the shelf's own count, the Studio's `.count`, is `ps-count` already)
  const count = h("div", "ps-rd-count")
  const commands = () => [...tools.querySelectorAll<HTMLButtonElement>(".ps-rd-btn"), play.button]
  /** Where the commands stand and in which form, for the box's width (called by `layout`). */
  function placeCommands(narrow: boolean, W: number) {
    if (narrow) {
      count.append(play.button, num)
      if (!count.isConnected) foot.insertBefore(count, turnEl)
    } else {
      if (count.isConnected) {
        foot.insertBefore(num, turnEl)
        count.remove()
      }
      tools.prepend(play.button)
    }
    if (full.enabled && !narrow) tools.append(full.button)
    else full.button.remove()
    const icons = !narrow && W < WORDS_FROM
    front.classList.toggle("is-icons", icons)
    // icon only: the word is the button's name and its tooltip
    for (const b of commands()) {
      if (narrow || icons) b.title = b.getAttribute("aria-label") ?? ""
      else b.removeAttribute("title")
    }
  }
  listen(host, "pointermove", (e) => {
    if (!moved(e)) return
    play.release()
    full.release()
  })
  // a press or a drag anywhere but on Pause stops Play
  listen(
    host,
    "pointerdown",
    (e) => {
      if (isOpen && play.on && !play.button.contains(e.target as Node)) play.stop()
    },
    { capture: true },
  )

  /* ── Zoom (item H9) ── */
  // built before the reader's own pointer listeners on the area: a press on the zoomed book is the zoom's
  const zoom = createZoom({
    front,
    area,
    cam,
    away: [$(".ps-rd-bar"), foot],
    box: () => box.box,
    shown,
    local,
    allowed: () => isOpen && revealed && gridEl.hidden && seq.length > 0 && entryAt(Math.round(q.t)).v !== views.length - 1,
    onStart() {
      play.stop()
      // the pages in view are drawn at 1600; zoomed, their pictures are asked at 3840 where the file is there
      zoomFiles(cam)
      // a second finger on the book: the page in the hand goes back where it was
      const d = drag
      drag = null
      area.classList.remove("is-dragging")
      if (d?.moved && !d.dead) {
        q.held = false
        go(d.home ?? Math.round(q.x))
      }
    },
    reduced: REDUCED,
  })
  /** What is shown at fit, in the root's pixels: the spread, or on a narrow box the page (computed, as `geom`). */
  function shown(): Rect {
    const gg = geo()
    const e = entryAt(clamp(Math.round(q.t), 0, seq.length - 1))
    const { hingeX, s } = camOf(e)
    const w = gg.pageW * s,
      ht = gg.pageH * s,
      y = gg.cy - ht / 2
    if (e.side === "R") return { x: hingeX, y, w, h: ht }
    if (e.side === "L") return { x: hingeX - w, y, w, h: ht }
    return { x: hingeX - w, y, w: 2 * w, h: ht }
  }

  // a pointer's place in the root's own pixels (a kit page may draw the site scaled down)
  function local(e: { clientX: number; clientY: number }) {
    const a = host.getBoundingClientRect()
    const s = a.width / (host.clientWidth || 1) || 1
    return { x: (e.clientX - a.left) / s, y: (e.clientY - a.top) / s }
  }

  /* ── geometry: computed, never measured, so it is known before the reader is shown ── */
  function geom(b: Book): Geom {
    const W = box.box.w,
      H = box.box.h
    // a phone held upright, and a tablet too: one page at a time (the shelf makes a pile on the same boxes)
    const narrow = (W < 720 && H > W * 0.9) || (W < 1000 && H > W * 1.15)
    const short = !narrow && H < 500 // a phone on its side: the book takes the height, the strip goes
    const ar = b.page.w / b.page.h
    const bar = narrow ? 52 : short ? 46 : 60
    if (narrow) {
      // One page at a time. A page whose picture sits inside wide margins is brought closer, until the picture
      // (not the paper round it) is as wide as the box: on a phone the photograph is the point. The page is laid
      // out at the largest size any page of this book is shown at (Z) and scaled down from there, so nothing is
      // ever a small picture stretched. Page, strip and counter sit together in the middle.
      const mx = 8,
        gap = 14,
        foot = 74
      const availW = W - 2 * mx,
        availH = H - bar - gap - foot - 22
      const pw1 = Math.floor(Math.min(availW, availH * ar))
      const ph1 = Math.round(pw1 / ar)
      const { zooms, Z } = zoomsFor(b, pw1, W, Math.min(2.2, (availH - 14) / ph1))
      const pageW = Math.round(pw1 * Z),
        pageH = Math.round(ph1 * Z)
      const top = bar + Math.max(6, (H - bar - 12 - (ph1 * Z + gap + foot)) * 0.46)
      const cm = pageW / b.page.w
      return { W, H, narrow, short, bar, foot, footTop: top + ph1 * Z + gap, mx, pageW, pageH, Z, zooms, inset: Math.max(1.5, 0.3 * cm), cy: top + (ph1 * Z) / 2, availW, availH }
    }
    const foot = short ? 30 : 92
    const mx = W < 900 ? 22 : Math.max(40, W * 0.045),
      my = short ? 6 : 14
    const availW = W - 2 * mx,
      availH = H - bar - foot - 2 * my
    const pageW = Math.floor(Math.min(availW / 2, availH * ar))
    const pageH = Math.round(pageW / ar)
    const cm = pageW / b.page.w
    return { W, H, narrow, short, bar, foot, footTop: null, mx, pageW, pageH, Z: 1, zooms: null, inset: Math.max(1.5, 0.3 * cm), cy: bar + my + availH / 2, availW, availH }
  }
  // narrow boxes: how close each page is brought (z, 1 = the page as wide as the box) and where its picture is
  function zoomsFor(b: Book, pw1: number, W: number, zMax: number) {
    const vs = viewsOf(b)
    const zooms = new Map<string, { z: number; bc: number }>()
    let Z = 1
    for (const e of seqFor(b, true)) {
      let z = 1,
        bc = 0.5
      const view = vs[e.v]
      if (e.side === "B") z = Math.min(1, (W - 20) / (2 * pw1))
      else if (view?.kind === "spread") {
        // a narrow sequence is built from the spreads themselves, so its spread views all have one
        const sp = b.spreads[view.spread],
          off0 = e.side === "R" ? 0.5 : 0
        if (!sp) continue
        let x0 = 1,
          x1 = 0
        for (const sl of sp.slots) {
          if (!sl.photoId || (sl.x + sl.w / 2 < 0.5 ? "L" : "R") !== e.side) continue
          x0 = Math.min(x0, (sl.x - off0) * 2)
          x1 = Math.max(x1, (sl.x + sl.w - off0) * 2)
        }
        const c = sp.caption
        if (c && c.page === e.side) {
          x0 = Math.min(x0, (c.x - off0) * 2)
          x1 = Math.max(x1, (c.x + c.w - off0) * 2)
        }
        if (x1 > x0) {
          // a little paper stays either side of the picture, unless the picture runs off the page there anyway
          x0 = Math.max(0, x0 - 0.045)
          x1 = Math.min(1, x1 + 0.045)
          z = clamp(W / ((x1 - x0) * pw1), 1, Math.max(1, zMax))
          if (z < 1.06) z = 1
          bc = (x0 + x1) / 2
        }
      }
      zooms.set(e.v + e.side, { z, bc })
      Z = Math.max(Z, z)
    }
    return { zooms, Z }
  }
  function seqFor(b: Book, narrow: boolean): Entry[] {
    const vs = viewsOf(b)
    if (!narrow) return vs.map((_, v) => ({ v, side: "B" }))
    const out: Entry[] = [{ v: 0, side: "R" }]
    b.spreads.forEach((sp, i) => {
      const v = i + 1
      const cross = sp.slots.some((s) => s.x < 0.47 && s.x + s.w > 0.53)
      if (cross) return void out.push({ v, side: "B" })
      const has = (side: "L" | "R") => sp.slots.some((s) => s.photoId && (s.x + s.w / 2 < 0.5 ? "L" : "R") === side) || sp.caption?.page === side
      const L = has("L"),
        R = has("R")
      if (L) out.push({ v, side: "L" })
      if (R) out.push({ v, side: "R" })
      if (!L && !R) out.push({ v, side: "B" })
    })
    out.push({ v: vs.length - 1, side: "L" }, { v: vs.length - 1, side: "R" })
    return out
  }
  // where the hinge sits and how large a page is, for one entry of the sequence
  function camOf(e: Entry) {
    const gg = geo()
    if (!gg.narrow) return { hingeX: gg.W / 2, s: 1 }
    const { z, bc } = gg.zooms?.get(e.v + e.side) ?? { z: 1, bc: 0.5 }
    const s = z / gg.Z
    if (e.side === "B") return { hingeX: gg.W / 2, s }
    const w = gg.pageW * s // the page as shown
    // a page brought closer than the box is wide runs off both edges; its picture is kept in the middle
    const left = w > gg.W ? clamp(gg.W / 2 - bc * w, gg.W - w, 0) : (gg.W - w) / 2
    return { hingeX: e.side === "R" ? left : left + w, s }
  }
  // the entry at a place in the sequence; a place outside it is a broken invariant (it always threw)
  function entryAt(i: number): Entry {
    const e = seq[i]
    if (!e) throw new Error(`reader: no entry ${i} of ${seq.length}`)
    return e
  }
  function indexOfView(view: number) {
    const i = seq.findIndex((e) => e.v === view)
    return i < 0 ? 0 : i
  }

  /* ── pages ── */
  function page(v: number, side: "L" | "R") {
    const key = v + side
    let el = cache.get(key)
    if (!el) {
      const b = cur()
      el = renderViewSide(b, v, side, { photosById, res: 1600, author, credit: creditOf(b), face })
      // print sizes are true to the page (a caption is 1.85% of its height); on a screen they get a floor
      for (const c of el.querySelectorAll<HTMLElement>(".ps-pb-caption")) c.style.fontSize = `max(var(--rd-cap, 12px), ${c.style.fontSize || "0px"})`
      for (const c of el.querySelectorAll<HTMLElement>(".ps-pb-folio")) c.style.fontSize = `max(var(--rd-fol, 10px), ${c.style.fontSize || "0px"})`
      cache.set(key, el)
    }
    return el
  }
  // A page element is a clipped spread, so both pages' captions and numbers are in it; `side` is the one seen.
  // Measured in the spread's own layout (offsets), so it is right on a leaf in the air too.
  function tidy(holder: HTMLElement, side: "L" | "R") {
    const el = holder.firstChild as HTMLElement | null
    if (!el || tidied.get(el) === tidyGen) return
    const sp = el.querySelector<HTMLElement>(".ps-pb-spread")
    const half = sp ? sp.offsetWidth / 2 : 0
    if (sp && !half) return // not laid out yet
    tidied.set(el, tidyGen)
    if (!sp) return
    // brought closer on a phone, the page's corners are off the box and its number with them
    const zoomed = single && zoomOf(holder) > 1.04
    const mine = (n: HTMLElement) => (n.offsetLeft + n.offsetWidth / 2 < half ? "L" : "R") === side
    hideFolios(sp, mine, captionBoxes(sp, mine), zoomed)
  }
  // how far the holder's page is brought closer (1: not at all)
  function zoomOf(holder: HTMLElement) {
    return geo().zooms?.get(keyOf.get(holder) ?? "")?.z ?? 1
  }
  function put(holder: HTMLElement, v: number, side: "L" | "R") {
    // a page element lives in one holder at a time, so look at what is really there, not at what was put last
    const el = page(v, side)
    keyOf.set(holder, v + side)
    if (holder.firstChild !== el || holder.childNodes.length !== 1) holder.replaceChildren(el)
    tidy(holder, side)
  }
  function warm(v: number) {
    for (let d = -2; d <= 3; d++) {
      const w = v + d
      if (w < 0 || w >= views.length) continue
      page(w, "L")
      page(w, "R")
    }
    for (const [key, el] of cache) {
      if (Math.abs(parseInt(key) - v) <= 4) continue
      dropFaces(el)
      cache.delete(key)
    }
  }

  function layout() {
    cancelHop()
    // a new layout is a new fit: a zoom does not outlive it
    zoom.fit(false)
    const b = cur()
    const gg = (g = geom(b))
    single = gg.narrow
    const keepView = seq.length ? entryAt(clamp(Math.round(q.x), 0, seq.length - 1)).v : 0
    seq = seqFor(b, single)
    const i = indexOfView(keepView)
    q.x = q.t = i
    q.v = 0
    front.classList.toggle("is-narrow", single)
    front.classList.toggle("is-short", gg.short)
    placeCommands(single, gg.W)
    front.style.setProperty("--foot-top", gg.footTop == null ? "auto" : gg.footTop.toFixed(1) + "px")
    // on an upright phone a wide book shows one page at a time; say once that turning the phone shows two
    const tell = single && COARSE && b.page.w > b.page.h * 1.15 && !turnTold
    turnEl.hidden = !tell
    clearTimeout(turnTimer)
    if (tell)
      turnTimer = setTimeout(() => {
        turnTold = true
        turnEl.hidden = true
      }, 7000)
    else if (!single && COARSE) turnTold = true
    tidyGen++
    // floors for the type printed on the pages, in layout pixels (a narrow box lays the page out Z times larger)
    front.style.setProperty("--z", gg.Z.toFixed(4))
    front.style.setProperty("--rd-cap", (single ? 10 * gg.Z : gg.short ? 9.5 : gg.W < 900 ? 10.5 : 12).toFixed(2) + "px")
    front.style.setProperty("--rd-fol", (single ? 8.5 * gg.Z : gg.short ? 8 : gg.W < 900 ? 9 : 10).toFixed(2) + "px")
    front.style.setProperty("--pw", gg.pageW + "px")
    front.style.setProperty("--ph", gg.pageH + "px")
    front.style.setProperty("--inset", gg.inset.toFixed(2) + "px")
    front.style.setProperty("--bar", gg.bar + "px")
    front.style.setProperty("--foot", gg.foot + "px")
    bookEl.style.left = -gg.pageW + "px"
    bookEl.style.top = gg.cy - gg.pageH / 2 + "px"
    drawnKey = ""
  }

  /* ── drawing a position ── */
  function draw() {
    const gg = geo()
    const n = seq.length
    const { a, b, f, at } = position(n)
    const turning = f > 0 && a.v !== b.v
    if (turning) drawTurn(gg, a, b, f)
    else drawRest(a, b, f)
    drawCam(gg, a, b, f)

    const key = at + "|" + n
    if (key !== drawnKey) {
      drawnKey = key
      drawView(at)
    }
  }
  // the places the position lies between, how far it is from the first (0..1), and the place it is at
  function position(n: number) {
    let a: Entry, b: Entry, f: number, at: number
    if (hop) {
      const lo = Math.min(hop.from, hop.to),
        hi = Math.max(hop.from, hop.to)
      a = entryAt(lo)
      b = entryAt(hi)
      f = clamp(q.x, 0, 1)
      at = hop.to
    } else {
      const x = clamp(q.x, 0, n - 1)
      const i = Math.min(n - 1, Math.floor(x + 1e-6))
      f = x - i
      a = entryAt(i)
      b = entryAt(Math.min(n - 1, i + 1))
      at = Math.round(x)
    }
    if (f < 0.0005) f = 0
    return { a, b, f, at }
  }
  // a leaf in the air between two views
  function drawTurn(gg: Geom, a: Entry, b: Entry, f: number) {
    put(hold.l, a.v, "L")
    put(hold.r, b.v, "R")
    put(hold.ff, a.v, "R")
    put(hold.fb, b.v, "L")
    const ang = 180 * f
    leafEl.hidden = false
    leafEl.style.transform = `perspective(${Math.round(gg.pageW * 6.5)}px) rotateY(${(-ang).toFixed(2)}deg)`
    const s = Math.sin((ang * Math.PI) / 180)
    // the shadow lies under the leaf: as wide as the leaf overhangs the page, gone when it stands upright
    // (the leaf comes towards the eye, so its edge is seen further out than its flat footprint),
    // with a soft edge that widens as the leaf rises
    const over = (Math.abs(Math.cos((ang * Math.PI) / 180)) * 6.5) / (6.5 - s)
    const reach = `scaleX(${Math.min(1, over + 0.2 * s + 0.04).toFixed(3)})`
    const dark = Math.min(1, s * 2.4).toFixed(3)
    if (ang < 90) {
      castR.style.transform = reach
      castR.style.opacity = dark
      castL.style.opacity = "0"
    } else {
      castL.style.transform = reach
      castL.style.opacity = dark
      castR.style.opacity = "0"
    }
    dimF.style.opacity = s.toFixed(3)
    dimB.style.opacity = s.toFixed(3)
  }
  // one view at rest
  function drawRest(a: Entry, b: Entry, f: number) {
    const v = f > 0.5 ? b.v : a.v
    put(hold.l, v, "L")
    put(hold.r, v, "R")
    if (!leafEl.hidden) {
      leafEl.hidden = true
      castR.style.opacity = castL.style.opacity = "0"
    }
  }
  // camera (narrow boxes pan across the spread)
  function drawCam(gg: Geom, a: Entry, b: Entry, f: number) {
    const ca = camOf(a),
      cb = camOf(b)
    const e = f * f * (3 - 2 * f)
    const hingeX = ca.hingeX + (cb.hingeX - ca.hingeX) * e,
      s = ca.s + (cb.s - ca.s) * e
    cam.style.transform = `translate(${hingeX.toFixed(2)}px,0) scale(${s.toFixed(4)})`
    cam.style.transformOrigin = `0 ${gg.cy}px`
    gg.hingeX = hingeX
    gg.s = s
  }
  // the reader came to another place: the counter, the strip, the end card and the pages around it
  function drawView(at: number) {
    const bk = cur()
    const { v, side } = entryAt(at)
    onView?.(v)
    // the counter says what is on the screen: one page number when one page is shown
    const view = views[v]
    const one = view?.kind === "spread" && side !== "B" ? spreadPages(bk, view.spread)[side] : 0
    num.textContent = view?.kind !== "spread" ? viewLabel(bk, v) : `${one ? String(one) : viewLabel(bk, v)} / ${String(pagesTotal(bk))}`
    markTab(v)
    // the end card goes away on a turn back: a focused command on it hands focus to the reader
    if (v !== views.length - 1 && endEl.contains(document.activeElement)) front.focus({ preventScroll: true })
    endEl.hidden = v !== views.length - 1
    // a picture of this view that did not arrive is asked again now that the reader is on it; its place keeps its
    // colour meanwhile (Designer Spec rd-demo-book-1 5)
    askAgain(page(v, "L"))
    askAgain(page(v, "R"))
    warm(v)
  }
  // the strip's tab of the view is on and scrolled to the middle
  function markTab(v: number) {
    for (const t of strip.children as HTMLCollectionOf<HTMLElement>) {
      const on = Number(t.dataset.v) === v
      t.classList.toggle("on", on)
      t.setAttribute("aria-selected", String(on))
      if (on) {
        const want = t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2
        strip.scrollTo({ left: want, behavior: revealed && !REDUCED ? "smooth" : "auto" })
      }
    }
  }
  function tick(now: number) {
    raf = 0
    // a slow frame counts in full (the spring steps at 240 Hz, so it holds at any dt): the turn keeps its time on a busy
    // machine; only a pause (a hidden tab) is cut short
    const dt = Math.min(0.25, (now - last) / 1000 || 0.016)
    last = now
    if (!q.held) {
      const steps = Math.ceil(dt / (1 / 240))
      for (let k = 0; k < steps; k++) {
        const acc = -170 * (q.x - q.t) - 26 * q.v
        q.v += (acc * dt) / steps
        q.x += (q.v * dt) / steps
      }
      if (Math.abs(q.x - q.t) < 0.0015 && Math.abs(q.v) < 0.01) {
        q.x = q.t
        q.v = 0
      }
    }
    if (hop && q.x === q.t) endHop()
    draw()
    // the next frame goes on from this frame's time, not from when its work ended: the spring runs on the clock, so
    // a turn takes as long however much a frame has to do (Designer Spec rd-demo-book-1 5, check 9)
    if (isOpen && (q.held || q.x !== q.t) && !raf && !dead) raf = requestAnimationFrame(tick)
  }
  /** Starts the frames from now; a running one goes on. */
  function kick() {
    if (!raf && !dead) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  function endHop() {
    if (!hop) return
    const i = hop.to
    hop = null
    q.x = q.t = i
    q.v = 0
    drawnKey = ""
  }
  function cancelHop() {
    hopToken++
    endHop()
    drawnKey = ""
  }
  const imgsReady = (els: HTMLElement[], ms: number) => {
    const one = (im: HTMLImageElement) =>
      (im.complete
        ? Promise.resolve()
        : new Promise((r) => {
            im.addEventListener("load", r, { once: true })
            im.addEventListener("error", r, { once: true })
          })
      ).then(() => im.decode().catch(() => {}))
    return Promise.race([Promise.all(els.flatMap((el) => [...el.querySelectorAll("img")]).map(one)), new Promise((r) => setTimeout(r, ms))])
  }
  /** To a place further than the next one: a single leaf goes straight there, once its pages are in. */
  function jump(i: number) {
    i = clamp(i, 0, seq.length - 1)
    cancelHop()
    const from = clamp(Math.round(q.x), 0, seq.length - 1)
    if (REDUCED || Math.abs(i - from) <= 1 || entryAt(i).v === entryAt(from).v) return go(i)
    q.x = q.t = from
    q.v = 0
    const token = hopToken
    const to = entryAt(i).v
    for (const t of strip.children as HTMLCollectionOf<HTMLElement>) t.classList.toggle("on", Number(t.dataset.v) === to)
    void imgsReady([page(to, "L"), page(to, "R")], 900).then(() => {
      if (token !== hopToken || !isOpen) return
      hop = { from, to: i }
      q.x = i > from ? 0 : 1
      q.t = 1 - q.x
      q.v = 0
      drawnKey = ""
      kick()
    })
  }
  function go(i: number, { instant = false } = {}) {
    cancelHop()
    q.t = clamp(i, 0, seq.length - 1)
    if (instant || REDUCED) {
      q.x = q.t
      q.v = 0
    }
    kick()
  }
  const step = (d: number) => {
    const at = hop ? hop.to : Math.round(q.t)
    go(at + d)
  }

  /* ── strip and grid ── */
  function thumb(v: number, res: 160 | 640) {
    const b = cur()
    const view = views[v]
    const t = h("div", "ps-rd-th")
    t.style.aspectRatio = `${2 * b.page.w}/${b.page.h}`
    if (view?.kind === "spread") t.append(renderSpread(b, view.spread, { photosById, res, folios: false, face }))
    else {
      const l = h("div", "ps-rd-th-half"),
        r = h("div", "ps-rd-th-half")
      l.append(renderViewSide(b, v, "L", { photosById, res, author, face }))
      r.append(renderViewSide(b, v, "R", { photosById, res, author, face }))
      t.append(l, r)
    }
    for (const img of t.querySelectorAll("img")) img.loading = "eager"
    return t
  }
  function buildStrip() {
    dropFaces(strip)
    strip.textContent = ""
    views.forEach((_, v) => {
      const b = h("button", "ps-rd-tab") as HTMLButtonElement
      b.type = "button"
      b.dataset.v = String(v)
      b.setAttribute("role", "tab")
      b.setAttribute("aria-label", viewLabel(cur(), v))
      b.append(thumb(v, 160))
      strip.append(b)
    })
  }
  function buildGrid() {
    dropFaces(gridIn)
    gridIn.textContent = ""
    views.forEach((_, v) => {
      const b = h("button", "ps-rd-cell") as HTMLButtonElement
      b.type = "button"
      b.dataset.v = String(v)
      const cap = h("span", "ps-rd-cell-n")
      cap.textContent = viewLabel(cur(), v)
      b.append(thumb(v, 640), cap)
      gridIn.append(b)
    })
    gridBuilt = true
  }
  // The whole book at once: the largest thumbnails with which every spread still fits the box, as one centred
  // block. Where that would make them too small to tell apart (a phone), fewer columns and a scroll.
  function sizeGrid() {
    const b = cur()
    const A = box.box
    const padX = Math.max(20, A.w * 0.03),
      gapX = 22,
      gapY = A.w < 720 ? 20 : 26,
      label = 19
    const gw = Math.min(A.w - 2 * padX, 1500),
      gh = A.h - (g ? g.bar : 60) - 12 - 40
    const n = views.length,
      ar = (2 * b.page.w) / b.page.h
    const least = ar >= 2 ? 240 : 150,
      most = Math.max(least, Math.min(560, A.h * 0.5 * ar))
    let best: { c: number; w: number } | null = null
    for (let c = 1; c <= 8; c++) {
      const rows = Math.ceil(n / c)
      const byW = (gw - (c - 1) * gapX) / c
      const byH = ((gh - (rows - 1) * gapY) / rows - label) * ar
      const w = Math.min(byW, byH, most)
      if (w >= least && (!best || w > best.w + 0.5)) best = { c, w }
    }
    if (!best) {
      // it cannot all fit: as many columns as keep a thumbnail legible
      let c = 1
      while (c < 6 && (gw - c * gapX) / (c + 1) >= least) c++
      best = { c, w: Math.min((gw - (c - 1) * gapX) / c, most) }
    }
    gridIn.style.setProperty("--gcols", String(best.c))
    gridIn.style.setProperty("--gw", Math.floor(best.c * best.w + (best.c - 1) * gapX) + "px")
    gridIn.style.setProperty("--ggap", gapY + "px")
  }
  function showGrid(on: boolean) {
    if (on) {
      cancelHop()
      play.stop()
    }
    if (on && !gridBuilt) buildGrid()
    if (on) sizeGrid()
    // keys are heard on the root, not on the document: a cell that goes with the grid hands its focus to the reader
    if (!on && gridEl.contains(document.activeElement)) front.focus({ preventScroll: true })
    gridEl.hidden = !on
    front.classList.toggle("ps-has-grid", on)
    if (on) {
      const c = gridIn.querySelector<HTMLElement>(`[data-v="${entryAt(Math.round(q.t)).v}"]`)
      for (const x of gridIn.children) x.classList.toggle("on", x === c)
      c?.focus({ preventScroll: true })
      c?.scrollIntoView({ block: "center" })
    }
  }

  /* ── input ── */
  // nothing in the reader is text to select or an image to drag away
  for (const ev of ["selectstart", "dragstart"] as const) listen(front, ev, (e) => e.preventDefault())
  listen(area, "pointerdown", (e) => {
    if (!revealed || e.button > 0 || (e.target as Element).closest("button")) return
    if (e.pointerType === "mouse") {
      // no native focus on a prevented press: the reader takes it, so its keys keep working
      e.preventDefault()
      if (!front.contains(document.activeElement)) front.focus({ preventScroll: true })
    }
    const p = local(e)
    drag = { id: e.pointerId, xs: p.x, ys: e.clientY, moved: false, dead: false, pts: [] }
    try {
      area.setPointerCapture(e.pointerId)
    } catch {
      /* the pointer is gone already */
    }
  })
  // A drag takes hold of one leaf and never more than one. The grabbed point of the page follows the pointer
  // round the gutter from wherever the leaf was when it was taken, so nothing jumps at the grab.
  function grab(d: Drag, x: number) {
    cancelHop()
    const gg = geo()
    const n = seq.length
    d.moved = true
    d.x0 = x
    let xg = clamp(q.x, 0, n - 1)
    const fl = Math.floor(xg + 1e-4),
      fr = xg - fl
    let lo: number, hi: number
    if (fr > 0.02 && fr < 0.98) {
      // a leaf is in the air: catch it
      lo = fl
      hi = fl + 1
      d.home = clamp(q.t, lo, hi)
    } else {
      xg = Math.round(xg)
      d.home = xg
      if (single) {
        lo = Math.max(0, xg - 1)
        hi = Math.min(n - 1, xg + 1)
      } else if (d.xs > (gg.hingeX ?? 0)) {
        lo = xg // the right-hand page: turn on
        hi = xg + 1
      } else {
        lo = xg - 1 // the left-hand page: turn back
        hi = xg
      }
      if (lo < 0 || hi > n - 1 || lo === hi) {
        d.dead = true // no leaf there to take
        return
      }
    }
    d.lo = lo
    d.hi = hi
    d.xg = xg
    d.f0 = xg - lo
    d.r = Math.max((fr > 0.02 && fr < 0.98 ? 0.5 : 0.3) * gg.pageW * (gg.s || 1), Math.abs(d.xs - (gg.hingeX ?? 0)))
    q.x = xg
    q.v = 0
    q.held = true
    area.classList.add("is-dragging")
  }
  listen(area, "pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const x = local(e).x
    const d = drag
    if (!d.moved && !begin(d, x, e.clientY)) return
    if (d.dead) return
    const nx = dragPos(d, x)
    d.pts.push({ x: nx, t: e.timeStamp })
    for (let p = d.pts[0]; p && d.pts.length > 2 && e.timeStamp - p.t > 110; p = d.pts[0]) d.pts.shift()
    q.x = nx
    q.v = 0
    kick()
  })
  // a press that has not moved yet: under 6 px it waits, mostly up or down it lets go, else it takes the leaf
  function begin(d: Drag, x: number, y: number) {
    const dx = x - d.xs
    if (Math.abs(dx) < 6) return false
    if (Math.abs(y - d.ys) > Math.abs(dx) * 1.4) {
      drag = null
      return false
    }
    grab(d, x)
    return true
  }
  // where the pointer at `x` puts the held leaf
  function dragPos(d: Drag, x: number) {
    const gg = geo()
    const lo = d.lo ?? 0,
      hi = d.hi ?? 0
    let nx: number
    if (single) nx = (d.xg ?? 0) - (x - (d.x0 ?? 0)) / (gg.W * 0.82)
    else nx = lo + Math.acos(clamp(Math.cos(Math.PI * (d.f0 ?? 0)) + (x - (d.x0 ?? 0)) / (d.r ?? 1), -1, 1)) / Math.PI
    return clamp(nx, lo, hi)
  }
  const release = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    const d = drag
    drag = null
    area.classList.remove("is-dragging")
    if (!d.moved) {
      tap(e)
      return
    }
    q.held = false
    if (d.dead) return
    settle(d, e)
  }
  // a press that never moved turns a page: on past the middle (or the gutter), else back
  function tap(e: PointerEvent) {
    if (e.type === "pointercancel") return
    const gg = geo()
    const x = local(e).x
    step(x > (single ? gg.W * 0.38 : (gg.hingeX ?? 0)) ? 1 : -1)
  }
  // the speed of the leaf at release, in places a second (0 unless the pointer was still moving)
  function velOf(d: Drag, e: PointerEvent) {
    const p0 = d.pts.at(0),
      p1 = d.pts.at(-1)
    let vel = 0
    if (p0 && p1 && p1 !== p0 && e.timeStamp - p1.t < 70) vel = (p1.x - p0.x) / Math.max(0.04, (p1.t - p0.t) / 1000)
    return vel
  }
  // a let-go leaf goes over or falls back
  function settle(d: Drag, e: PointerEvent) {
    // Let go past the half and the leaf goes over; before it, it falls back. Speed counts only as a real
    // flick: the pointer still moving at the moment of release, having carried the leaf a fair way.
    const touch = e.pointerType !== "mouse"
    const vel = velOf(d, e)
    const moved = q.x - (d.xg ?? 0)
    const flick = Math.abs(vel) > (touch ? 1.3 : 2.4) && Math.abs(moved) > (touch ? 0.07 : 0.22) && Math.sign(vel) === Math.sign(moved)
    let t: number
    if (flick) t = vel > 0 ? Math.floor(q.x + 1e-6) + 1 : Math.ceil(q.x - 1e-6) - 1
    else if (Math.abs(moved) < 0.03) t = d.home ?? 0
    else t = Math.round(q.x)
    t = clamp(t, d.lo ?? 0, d.hi ?? 0)
    q.v = Math.sign(vel) === Math.sign(t - q.x) ? clamp(vel, -4, 4) : 0
    go(t)
  }
  listen(area, "pointerup", release)
  listen(area, "pointercancel", release)

  listen(strip, "click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(".ps-rd-tab")
    if (b) jump(indexOfView(Number(b.dataset.v)))
  })
  listen(gridIn, "click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(".ps-rd-cell")
    if (!b) return
    go(indexOfView(Number(b.dataset.v)), { instant: true })
    showGrid(false)
  })
  listen($(".ps-rd-close"), "click", () => requestClose())
  listen($(".ps-rd-end-close"), "click", () => requestClose())
  listen(nextBtn, "click", () => onNext?.())
  listen($(".ps-rd-grid-btn"), "click", () => showGrid(gridEl.hidden !== false))
  // spec rd-shelf 2: the kit writes no address, so Copy link copies the kit page's own (the Preview has none)
  const share = front.querySelector<HTMLElement>(".ps-rd-share")
  if (share) listen(share, "click", () => {
    const url = location.href
    const fallback = () => {
      // no clipboard permission (an embedded frame, an old browser): the old way still works in most
      let ok = false
      try {
        const ta = document.createElement("textarea")
        ta.value = url
        ta.setAttribute("readonly", "")
        ta.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none"
        document.body.append(ta)
        ta.select()
        ok = document.execCommand("copy")
        ta.remove()
        front.focus({ preventScroll: true })
      } catch {
        /* nothing more to try */
      }
      return ok
    }
    void navigator.clipboard
      .writeText(url)
      .then(
        () => true,
        () => fallback(),
      )
      .then((ok) => toast?.(ok ? "Link copied" : "Copy this page's address to share it"))
  })
  // keys are heard on the root; while the book is open they are the reader's and the shelf under it hears none
  listen(
    host,
    "keydown",
    (e) => {
      if (!isOpen) return
      e.stopPropagation()
      // any key stops Play, but the press of Pause itself (Enter or Space on it)
      const onPlay = e.target === play.button && (e.key === "Enter" || e.key === " ")
      if (!onPlay) play.stop()
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!gridEl.hidden) {
        gridKey(e)
        return
      }
      const k = e.key
      if (zoomKey(k, e)) return
      // one layer a press: full screen first (in real full screen the browser takes this Esc itself), then zoom,
      // then the book
      if (k === "Escape") return escape()
      readerKey(k, e)
    },
    { capture: true },
  )
  // over All pages, Esc and G go back to the book
  function gridKey(e: KeyboardEvent) {
    if (e.key === "Escape" || e.key.toLowerCase() === "g") {
      showGrid(false)
      e.preventDefault()
    }
  }
  // zoom: `+` and `−` step about the middle, `0` fits; true when the key was one of them
  function zoomKey(k: string, e: KeyboardEvent) {
    if (k === "+" || k === "=" || k === "-" || k === "−" || k === "0") {
      if (k === "0") zoom.fit()
      else zoom.by(k === "+" || k === "=" ? STEP : 1 / STEP)
      e.preventDefault()
      return true
    }
    return false
  }
  function readerKey(k: string, e: KeyboardEvent) {
    // every other key of the reader first returns to fit, then does its work
    const turn = isTurnKey(k)
    if (zoom.on && (turn || k.toLowerCase() === "g")) zoom.fit()
    if (isOnKey(k, e)) {
      step(1)
      e.preventDefault()
    } else if (k === "ArrowLeft" || k === "PageUp") {
      step(-1)
      e.preventDefault()
    } else if (k === "Home") jump(0)
    else if (k === "End") jump(seq.length - 1)
    else if (k.toLowerCase() === "g") showGrid(true)
  }

  function escape() {
    if (!isOpen) return
    play.stop()
    if (!gridEl.hidden) showGrid(false)
    else if (full.on) full.exit()
    else if (zoom.on) zoom.fit()
    else requestClose()
  }
  function requestClose() {
    if (!isOpen) return
    cancelHop()
    const view = entryAt(clamp(Math.round(q.x), 0, seq.length - 1)).v
    go(indexOfView(view), { instant: true })
    draw()
    onClose?.(view)
  }
  function leave() {
    if (!isOpen) return Promise.resolve()
    cancelHop()
    revealed = false
    front.classList.add("is-leaving")
    return new Promise<void>((r) => setTimeout(r, REDUCED ? 0 : 190))
  }

  /* ── life cycle ── */
  function open(b: Book, view: number) {
    book = b
    views = viewsOf(b)
    for (const el of cache.values()) dropFaces(el)
    cache.clear()
    gridBuilt = false
    seq = []
    q.x = q.t = 0
    q.v = 0
    q.held = false
    isOpen = true
    revealed = false
    clearTimeout(closeTimer)
    root.hidden = false
    front.hidden = false
    cancelHop()
    drag = null
    try {
      getSelection()?.removeAllRanges()
    } catch {
      /* no selection to clear */
    }
    paintRoom(b)
    showNext(b)
    layout()
    q.x = q.t = indexOfView(view)
    buildStrip()
    draw()
    front.classList.remove("is-revealed", "is-leaving")
    showGrid(false)
    requestAnimationFrame(() => {
      if (!isOpen) return
      root.classList.add("is-on")
      front.classList.add("is-on")
    })
  }
  function paintRoom(b: Book) {
    // the room takes the new book's colour; from one book to the next it changes over, it does not cut
    const [bk1, bk2] = roomOf(b.color || b.cover.color)
    const fresh = !root.classList.contains("is-on")
    if (fresh) for (const l of backs) l.style.transition = "none"
    backOn = 1 - backOn
    // two layers, both in the root's markup
    const backIn = backs[backOn],
      backOut = backs[1 - backOn]
    backIn?.style.setProperty("--bk1", bk1)
    backIn?.style.setProperty("--bk2", bk2)
    backIn?.classList.add("on")
    backOut?.classList.remove("on")
    if (fresh) {
      backs[0]?.getBoundingClientRect() // a reflow, so the cleared transition starts from here
      for (const l of backs) l.style.transition = ""
    }
    front.style.setProperty("--bk2", bk2)
    stampInk(b)
  }
  function stampInk(b: Book) {
    // the last page is printed on the endpaper (the book's colour, a little lighter): ink that reads on it
    const endL = lumOf(b.color || b.cover.color) * 0.86 + 0.14
    front.style.setProperty("--cloth", b.cover.color)
    front.style.setProperty("--stamp", endL > 0.2 ? "#121311" : "#f4f5f1")
    front.style.setProperty("--stamp-on", endL > 0.2 ? "#f4f5f1" : b.color || b.cover.color)
  }
  // the title and the end card's next book
  function showNext(b: Book) {
    $(".ps-rd-title").textContent = b.title
    const nx = nextOf?.(b)
    nextBtn.hidden = !nx || nx === b
    if (nx) {
      $(".ps-rd-next-t").textContent = nx.title
      nextBtn.setAttribute("aria-label", `Next on the shelf: ${nx.title}`)
      nextC.style.setProperty("--nc-ar", (nx.page.w / nx.page.h).toFixed(4))
      nextC.replaceChildren(renderCover(nx, { photosById, face: "front", res: 640 }))
    }
  }
  function ready(ms = 1500) {
    return imgsReady([...area.querySelectorAll<HTMLElement>(".ps-rd-half")], ms)
  }
  function reveal() {
    revealed = true
    front.classList.add("is-revealed")
    drawnKey = ""
    draw()
    front.focus({ preventScroll: true })
  }
  function close() {
    isOpen = false
    revealed = false
    cancelHop()
    drag = null
    q.held = false
    clearTimeout(turnTimer)
    play.stop()
    zoom.fit(false)
    front.classList.remove("is-revealed", "is-on", "is-leaving", "is-rest")
    root.classList.remove("is-on")
    showGrid(false)
    closeTimer = setTimeout(
      () => {
        if (!isOpen) {
          root.hidden = true
          front.hidden = true
        }
      },
      REDUCED ? 0 : 420,
    )
  }
  function resize() {
    if (!isOpen) return
    layout()
    draw()
    if (!gridEl.hidden) sizeGrid()
  }
  off.push(box.onResize(resize))

  return {
    open,
    ready,
    reveal,
    close,
    leave,
    showGrid,
    play: (hold) => play.start(hold),
    showFull: (state) => full.show(state),
    zoom: (z, at) => zoom.to(z, at),
    escape,
    get isOpen() {
      return isOpen
    },
    get view() {
      return !seq.length ? 0 : hop ? entryAt(hop.to).v : entryAt(Math.round(q.t)).v
    },
    destroy() {
      dead = true
      isOpen = false
      cancelAnimationFrame(raf)
      clearTimeout(turnTimer)
      clearTimeout(closeTimer)
      for (const f of off) f()
      play.destroy()
      zoom.destroy()
      full.destroy()
      box.destroy()
      for (const el of cache.values()) dropFaces(el)
      dropFaces(root)
      root.remove()
      front.remove()
    },
  }
}
